/* Cinelog web uygulamasının bağlanacağı SQL Server kullanıcısı.
   SSMS'te Windows Authentication ile bağlıyken çalıştırın.
   Not: Bu kullanıcıyla giriş yapabilmek için sunucunun
   "SQL Server and Windows Authentication mode" ayarında olması gerekir (README Adım 2). */

USE master;
GO
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'cinelog_app')
    CREATE LOGIN cinelog_app
        WITH PASSWORD = N'Cinelog.2026!',
             DEFAULT_DATABASE = CinelogDB,
             CHECK_POLICY = OFF;
GO
USE CinelogDB;
GO
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'cinelog_app')
    CREATE USER cinelog_app FOR LOGIN cinelog_app;
GO
-- Uygulama yalnızca veri okuyup yazabilsin (tablo silme/değiştirme yetkisi yok)
ALTER ROLE db_datareader ADD MEMBER cinelog_app;
ALTER ROLE db_datawriter ADD MEMBER cinelog_app;
GO
-- Kontrol
SELECT dp.name AS Kullanici, r.name AS Rol
FROM sys.database_role_members rm
JOIN sys.database_principals r  ON r.principal_id  = rm.role_principal_id
JOIN sys.database_principals dp ON dp.principal_id = rm.member_principal_id
WHERE dp.name = N'cinelog_app';
