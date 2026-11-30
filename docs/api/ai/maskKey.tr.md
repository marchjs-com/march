`maskKey(key)`, bir API anahtarını ekranda göstermesi güvenli kısa bir metne çevirir: anahtarın başı (türünü anlamaya
yetecek kadar), dört nokta ve uzun anahtarlarda son dört karakter. Kullanıcı bir listede "kendi" anahtarını tanır;
omzunun üstünden bakan biri ya da bir ekran görüntüsü anahtarı okuyamaz.

## Ne zaman kullanılır

- Ayarlardaki kayıtlı anahtarlar listesi, bildirim ("sk-ant-••••9f2a kaydedildi"), günlük satırı: **maskKey(key)**.
- Ham `AiKey.key` değerini hiçbir zaman göstermeyin ya da günlüğe yazmayın; kullanıcının ya da günlüğün görebildiği her
  yerde maskeleyin.

## Nasıl çalışır

Başın ne kadarının zararsız bir "tür işareti" olduğuna karar verir:

- anahtar bilinen bir sağlayıcı önekiyle başlıyorsa (`sk-ant-`, `sk-or-`, `gsk_`, `xai-`…) eşleşen en uzun önek gösterilir;
- değilse ilk iki karakterden sonraki ilk `-` ya da `_`'ye kadar olan kısım artı üç karakter; ayraç yoksa 3 karaktere kadar;
- her durumda en çok 7 karakter ve anahtarın en çok dörtte biri, böylece kısa anahtar çok az şey açığa vurur.

Ardından `••••` gelir (uzunluk ne olursa olsun dört nokta) ve yalnız anahtar 24 karakter ya da daha uzunsa son dört
karakter eklenir. Sonuç anahtarın uzunluğunu kimseye söylemez.

## Örnek

```ts
import { maskKey } from "march/ai";

maskKey("sk-ant-api03-0123456789abcdefghijklmn");   // "sk-ant-••••klmn"
maskKey("sk-abc123");                               // "sk••••"  (short: nothing from the end)
```

## Sık yapılan hatalar

- Yalnız arayüzde maskeleyip sonra anahtarı günlüğe yazmak: günlüklerde ve hata raporlarında da maskeleyin.
- Anahtarları karşılaştırmak için maskeli metni kullanmak: iki farklı anahtar aynı görünebilir. Kimlikleri
  (`AiKey.id`) karşılaştırın.
