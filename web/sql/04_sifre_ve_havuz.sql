/* =====================================================
   CinelogDB - Şifre Sıfırlama Kodları ve Gerçekçi Turnuva Havuzu Şeması
   ===================================================== */
USE [CinelogDB];
GO

SET NOCOUNT ON;

/* 1. Şifre sıfırlama kodları tablosu */
IF OBJECT_ID('dbo.SifreSifirlamaKodlari', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.SifreSifirlamaKodlari (
        [KodID]               INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        [KullaniciID]         INT          NOT NULL,
        [KodHash]             VARCHAR(64)  NOT NULL,
        [SonGecerlilikTarihi] DATETIME     NOT NULL,
        [KullanildiMi]        BIT          NOT NULL CONSTRAINT DF_SifreSifirlama_Kullanildi DEFAULT 0,
        [OlusturmaTarihi]     DATETIME     NOT NULL CONSTRAINT DF_SifreSifirlama_Tarih DEFAULT GETDATE(),
        CONSTRAINT FK_SifreSifirlama_Kullanicilar FOREIGN KEY ([KullaniciID]) REFERENCES dbo.Kullanicilar([KullaniciID])
    );
END
GO

/* 2. Gerçekçi turnuva aday filtrelemesi için OneCikanMi sütunları */
IF COL_LENGTH('dbo.Kisiler', 'OneCikanMi') IS NULL
BEGIN
    ALTER TABLE dbo.Kisiler ADD [OneCikanMi] BIT NOT NULL CONSTRAINT DF_Kisiler_OneCikan DEFAULT 0;
END
GO

IF COL_LENGTH('dbo.Filmler', 'OneCikanMi') IS NULL
BEGIN
    ALTER TABLE dbo.Filmler ADD [OneCikanMi] BIT NOT NULL CONSTRAINT DF_Filmler_OneCikan DEFAULT 1;
END
GO

/* 3. Gerçekçi Turnuva Kategorileri */
MERGE dbo.Turnuvalar AS target
USING (VALUES
    ('en-iyi-film',             N'En İyi Film',               N'Sinema tarihinin en büyük başyapıtları ikili eleme ağacında karşı karşıya!', 'Film', NULL, NULL, 16),
    ('en-iyi-oyuncu',           N'En İyi Oyuncu',             N'Dünya sinemasına damga vurmuş efsane başrol oyuncuları arasından 1 numaranı seç.', 'Kisi', NULL, 'Oyuncu', 16),
    ('en-iyi-yonetmen',         N'En İyi Yönetmen',           N'Sinema tarihine yön veren usta yönetmenler ikili elemede.', 'Kisi', NULL, 'Yonetmen', 16),
    ('en-iyi-aksiyon',          N'En İyi Aksiyon Filmi',      N'Adrenalini zirveye taşıyan kült aksiyon filmleri turnuvası.', 'Film', N'Aksiyon', NULL, 16),
    ('en-iyi-gerilim',          N'En İyi Gerilim Filmi',      N'Son ana kadar nefes kesen gerilim başyapıtlarından 1 numaranı belirle.', 'Film', N'Gerilim', NULL, 16),
    ('en-iyi-bilim-kurgu',      N'En İyi Bilim Kurgu Filmi',  N'Ufkunu açan bilim kurgu klasikleri turnuva ağacında!', 'Film', N'Bilim Kurgu', NULL, 16),
    ('en-iyi-dram',             N'En İyi Dram Filmi',         N'En güçlü dramatik hikayeler arasından kalbine dokunanı seç.', 'Film', N'Dram', NULL, 16),
    ('en-iyi-suc',              N'En İyi Suç Filmi',          N'Mafya, dedektiflik ve soygun sinemasının zirvesi hangisi?', 'Film', N'Suç', NULL, 16),
    ('en-iyi-fantastik-macera', N'En İyi Macera Filmi',       N'Unutulmaz dünyalara götüren epik macera ve fantastik yapımlar.', 'Film', N'Macera', NULL, 16),
    ('en-iyi-animasyon',        N'En İyi Animasyon Filmi',    N'Her yaştan izleyiciyi büyüleyen efsane animasyon filmleri.', 'Film', N'Animasyon', NULL, 16)
) AS src (Slug, Baslik, Aciklama, Kategori, FiltreTurAdi, RolFiltre, VarsayilanBoyut)
ON target.Slug = src.Slug
WHEN MATCHED THEN
    UPDATE SET Baslik = src.Baslik, Aciklama = src.Aciklama, VarsayilanBoyut = src.VarsayilanBoyut
WHEN NOT MATCHED THEN
    INSERT (Slug, Baslik, Aciklama, Kategori, FiltreTurAdi, RolFiltre, VarsayilanBoyut)
    VALUES (src.Slug, src.Baslik, src.Aciklama, src.Kategori, src.FiltreTurAdi, src.RolFiltre, src.VarsayilanBoyut);
GO
