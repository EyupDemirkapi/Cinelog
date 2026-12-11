/* =====================================================
   CinelogDB - Kullanıcı Birleştirme, Süreli Skorlar ve Turnuva Şeması
   ===================================================== */
USE [CinelogDB];
GO

SET NOCOUNT ON;

/* 1. EyupD dışındaki kullanıcıların etkinliklerini EyupD'ye aktar ve kaldır */
DECLARE @HedefID INT = (SELECT TOP 1 KullaniciID FROM dbo.Kullanicilar WHERE KullaniciAdi = N'EyupD');

IF @HedefID IS NOT NULL
BEGIN
    BEGIN TRAN;

    -- EyupD'yi Admin yap (yönetim ve test onayları için)
    UPDATE dbo.Kullanicilar SET Rol = 'Admin' WHERE KullaniciID = @HedefID;

    -- İzleme Günlüğü
    UPDATE dbo.IzlemeGunlugu SET KullaniciID = @HedefID WHERE KullaniciID <> @HedefID;

    -- İnceleme Beğenileri (PK çakışmasını önleyerek)
    INSERT INTO dbo.IncelemeBegenileri (KullaniciID, GunlukID, BegeniTarihi)
    SELECT @HedefID, b.GunlukID, MIN(b.BegeniTarihi)
    FROM dbo.IncelemeBegenileri b
    WHERE b.KullaniciID <> @HedefID
      AND NOT EXISTS (
          SELECT 1 FROM dbo.IncelemeBegenileri b2
          WHERE b2.KullaniciID = @HedefID AND b2.GunlukID = b.GunlukID
      )
    GROUP BY b.GunlukID;

    DELETE FROM dbo.IncelemeBegenileri WHERE KullaniciID <> @HedefID;

    -- İzlenecekler Listesi (PK çakışmasını önleyerek)
    INSERT INTO dbo.IzleneceklerListesi (KullaniciID, FilmID, EklenmeTarihi)
    SELECT @HedefID, i.FilmID, MIN(i.EklenmeTarihi)
    FROM dbo.IzleneceklerListesi i
    WHERE i.KullaniciID <> @HedefID
      AND NOT EXISTS (
          SELECT 1 FROM dbo.IzleneceklerListesi i2
          WHERE i2.KullaniciID = @HedefID AND i2.FilmID = i.FilmID
      )
    GROUP BY i.FilmID;

    DELETE FROM dbo.IzleneceklerListesi WHERE KullaniciID <> @HedefID;

    -- Listeler
    UPDATE dbo.Listeler SET KullaniciID = @HedefID WHERE KullaniciID <> @HedefID;

    -- Testler (Oluşturan ve Onaylayan)
    UPDATE dbo.Testler SET OlusturanKullaniciID = @HedefID WHERE OlusturanKullaniciID <> @HedefID;
    UPDATE dbo.Testler SET OnaylayanAdminID = @HedefID WHERE OnaylayanAdminID IS NOT NULL AND OnaylayanAdminID <> @HedefID;

    -- Oyun Skorları
    UPDATE dbo.OyunSkorlari SET KullaniciID = @HedefID WHERE KullaniciID <> @HedefID;

    -- Diğer kullanıcıları sil
    DELETE FROM dbo.Kullanicilar WHERE KullaniciID <> @HedefID;

    COMMIT TRAN;
END
GO

/* 2. OyunSkorlari tablosuna süre (saniye) sütunu ekle */
IF COL_LENGTH('dbo.OyunSkorlari', 'SureSaniye') IS NULL
BEGIN
    ALTER TABLE dbo.OyunSkorlari ADD [SureSaniye] INT NULL;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_OyunSkorlari_SureSaniye')
BEGIN
    ALTER TABLE dbo.OyunSkorlari
        ADD CONSTRAINT CK_OyunSkorlari_SureSaniye CHECK ([SureSaniye] IS NULL OR [SureSaniye] >= 0);
END
GO

-- Mevcut skorlara örnek tamamlanma süreleri ata (boş olanlara)
;WITH Numarali AS (
    SELECT SkorID, Puan, ROW_NUMBER() OVER (ORDER BY SkorID) AS rn
    FROM dbo.OyunSkorlari
    WHERE SureSaniye IS NULL
)
UPDATE o
SET o.SureSaniye = CASE
    WHEN n.Puan = 100 THEN 16 + (n.rn * 5) % 25
    WHEN n.Puan >= 80 THEN 22 + (n.rn * 7) % 30
    ELSE 28 + (n.rn * 9) % 35
END
FROM dbo.OyunSkorlari o
JOIN Numarali n ON n.SkorID = o.SkorID;
GO

/* 3. Kisiler tablosuna isteğe bağlı FotoURL sütunu ekle */
IF COL_LENGTH('dbo.Kisiler', 'FotoURL') IS NULL
BEGIN
    ALTER TABLE dbo.Kisiler ADD [FotoURL] NVARCHAR(300) NULL;
END
GO

/* 4. Uwufufu Tarzı İkili Eleme Turnuvaları tabloları */
IF OBJECT_ID('dbo.Turnuvalar', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Turnuvalar (
        [TurnuvaID]       INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [Slug]            VARCHAR(60)   NOT NULL UNIQUE,
        [Baslik]          NVARCHAR(150) NOT NULL,
        [Aciklama]        NVARCHAR(400) NULL,
        [Kategori]        VARCHAR(20)   NOT NULL CONSTRAINT CK_Turnuvalar_Kategori CHECK ([Kategori] IN ('Film', 'Kisi')),
        [FiltreTurAdi]    NVARCHAR(50)  NULL,
        [RolFiltre]       VARCHAR(20)   NULL,
        [VarsayilanBoyut] INT           NOT NULL CONSTRAINT DF_Turnuvalar_Boyut DEFAULT 16 CONSTRAINT CK_Turnuvalar_Boyut CHECK ([VarsayilanBoyut] IN (8, 16, 32)),
        [OlusturmaTarihi] DATETIME      NOT NULL CONSTRAINT DF_Turnuvalar_OlusturmaTarihi DEFAULT GETDATE()
    );
END
GO

IF OBJECT_ID('dbo.TurnuvaSonuclari', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.TurnuvaSonuclari (
        [SonucID]          INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [TurnuvaID]        INT         NOT NULL,
        [KullaniciID]      INT         NULL,
        [KazananTipi]      VARCHAR(10) NOT NULL CONSTRAINT CK_TurnuvaSonuclari_Tip CHECK ([KazananTipi] IN ('Film', 'Kisi')),
        [KazananID]        INT         NOT NULL,
        [Boyut]            INT         NOT NULL CONSTRAINT CK_TurnuvaSonuclari_Boyut CHECK ([Boyut] IN (8, 16, 32)),
        [SureSaniye]       INT         NULL,
        [TamamlanmaTarihi] DATETIME    NOT NULL CONSTRAINT DF_TurnuvaSonuclari_Tarih DEFAULT GETDATE(),
        CONSTRAINT FK_TurnuvaSonuclari_Turnuvalar FOREIGN KEY ([TurnuvaID]) REFERENCES dbo.Turnuvalar([TurnuvaID]),
        CONSTRAINT FK_TurnuvaSonuclari_Kullanicilar FOREIGN KEY ([KullaniciID]) REFERENCES dbo.Kullanicilar([KullaniciID])
    );
END
GO

/* Varsayılan Turnuva Oyunları */
MERGE dbo.Turnuvalar AS target
USING (VALUES
    ('en-iyi-film',        N'En İyi Film',               N'Tüm sinema arşivinden seçkin filmler ikili eleme ağacında karşı karşıya!', 'Film', NULL, NULL, 16),
    ('en-iyi-oyuncu',      N'En İyi Oyuncu',             N'Unutulmaz performanslarıyla öne çıkan oyuncular arasından favorini seç.',   'Kisi', NULL, 'Oyuncu', 16),
    ('en-iyi-aksiyon',     N'En İyi Aksiyon Filmi',      N'Adrenalini yüksek en iyi aksiyon filmleri turnuvası.',                      'Film', N'Aksiyon', NULL, 8),
    ('en-iyi-gerilim',     N'En İyi Gerilim Filmi',      N'Son ana kadar nefes kesen gerilim filmlerinden 1 numaranı belirle.',        'Film', N'Gerilim', NULL, 16),
    ('en-iyi-bilim-kurgu', N'En İyi Bilim Kurgu Filmi',  N'Ufkunu açan bilim kurgu başyapıtları turnuva ağacında!',                   'Film', N'Bilim Kurgu', NULL, 8),
    ('en-iyi-dram',        N'En İyi Dram Filmi',         N'En güçlü dramatik hikayeler arasından kalbine dokunanı seç.',               'Film', N'Dram', NULL, 16),
    ('en-iyi-suc',         N'En İyi Suç Filmi',          N'Mafya, dedektiflik ve soygun sinemasının zirvesi hangisi?',                'Film', N'Suç', NULL, 8),
    ('en-iyi-yonetmen',    N'En İyi Yönetmen',           N'Sinemaya yön veren usta yönetmenler ikili elemede.',                        'Kisi', NULL, 'Yonetmen', 16)
) AS src (Slug, Baslik, Aciklama, Kategori, FiltreTurAdi, RolFiltre, VarsayilanBoyut)
ON target.Slug = src.Slug
WHEN NOT MATCHED THEN
    INSERT (Slug, Baslik, Aciklama, Kategori, FiltreTurAdi, RolFiltre, VarsayilanBoyut)
    VALUES (src.Slug, src.Baslik, src.Aciklama, src.Kategori, src.FiltreTurAdi, src.RolFiltre, src.VarsayilanBoyut);
GO
