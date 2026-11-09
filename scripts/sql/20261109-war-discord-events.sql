-- Savaş duyurusunun gittiği her Discord sunucusundaki "Zamanlanmış Etkinlik"
-- kimliğini tutar: JSON [{serverId, eventId}].
--
-- Eski tek-sunuculu alan (wars."discordEventId") ana klanın etkinliğini
-- göstermeye devam ediyor; çözücü, bu sütun boşken eski alanı ana sunucunun
-- kaydı sayıyor, yani mevcut savaşların bağı kopmuyor. Geri alınabilir:
-- sütunu düşürmek eski davranışa döndürür.
ALTER TABLE wars ADD COLUMN IF NOT EXISTS "discordEvents" TEXT NOT NULL DEFAULT '[]';
