/* =====================================================
   CinelogDB - TelefonNo Sütununun Kaldırılması ve E-postanın Zorunlu Yapılması
   ===================================================== */
USE [CinelogDB];
GO

IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Kullanicilar_Iletisim')
    ALTER TABLE dbo.Kullanicilar DROP CONSTRAINT CK_Kullanicilar_Iletisim;
GO

IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Kullanicilar_TelefonNo' AND object_id = OBJECT_ID(N'dbo.Kullanicilar'))
    DROP INDEX UX_Kullanicilar_TelefonNo ON dbo.Kullanicilar;
GO

IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_Kullanicilar_Eposta' AND object_id = OBJECT_ID(N'dbo.Kullanicilar'))
    DROP INDEX UX_Kullanicilar_Eposta ON dbo.Kullanicilar;
GO

IF COL_LENGTH('dbo.Kullanicilar', 'TelefonNo') IS NOT NULL
    ALTER TABLE dbo.Kullanicilar DROP COLUMN [TelefonNo];
GO

ALTER TABLE dbo.Kullanicilar ALTER COLUMN [Eposta] NVARCHAR(100) NOT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.key_constraints WHERE name = N'UQ_Kullanicilar_Eposta')
    ALTER TABLE dbo.Kullanicilar ADD CONSTRAINT UQ_Kullanicilar_Eposta UNIQUE ([Eposta]);
GO
