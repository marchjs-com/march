`removeMessages(loc, keys)`, bir dilin iletilerinden bazı çevirileri siler ve sildiklerini geri verir. O anahtarların
metni, hiç çevrilmemiş gibi yedeğe düşer: önce temel dil (`"pt-BR"` için `"pt"`), sonra yedek dil (varsayılan
İngilizce), en sonda anahtarın kendisi. Ekrandaki her şey bir anda güncellenir.

## Ne zaman kullanılır

- Eksik çeviri durumunu denemek ya da test etmek: birkaç anahtarı çıkar, yedeği gör, sonra geri koy.
- Birinin bir metni silip geri alabildiği çevirmen düzenleyicisi ya da canlı düzenleme aracı.
- Bir eklenti ya da isteğe bağlı modül kaldırılınca onun metinlerini bellekten atmak.
- Dil değiştirmek için değil (`setLocale` kullan), bir metni değiştirmek için de değil (eskisinin üstüne birleştiren
  `messages(loc, { key: "yeni" })` yeter).

## Nasıl çalışır

Fonksiyon dilin ileti tablosuna bakar; `keys` içindeki ve tabloda bulunan her anahtar için çifti sonuç nesnesine kopyalar
ve tablodan siler. Sonra `messages(loc, {})` çağırır: boş bir birleştirme; tek amacı her `t()` çağrısının okuduğu sürüm
sinyalini artırmaktır, böylece bağlı metinler yeniden çizilir. Tabloda olmayan anahtarlar yok sayılır (sonuçta
görünmez). Dilin hiç iletisi yoksa `{}` döner.

## Parametreler

- `loc` — iletileri düzenlenecek dil kodu (`"tr"`).
- `keys` — anahtarların herhangi bir dolaşılabilir kümesi (dizi, `Set`).

## Dönüş değeri

Tam olarak silinenleri içeren `{ anahtar: metin }` nesnesi. Geri almak için `messages(loc, removed)`'a ver.

## Örnek

```ts
import { messages, removeMessages, setLocale, t } from "march/i18n";

messages("en", { "save": "Save", "cancel": "Cancel" });
messages("tr", { "save": "Kaydet", "cancel": "Vazgeç" });
await setLocale("tr");

const removed = removeMessages("tr", ["cancel"]);
t("cancel"); // "Cancel" (falls back to the English text)

messages("tr", removed); // undo
t("cancel"); // "Vazgeç"
```

## Sık yapılan hatalar

- Dönüş değerini atmak ve sonra metinleri geri yükleyememek.
- Ekranda anahtarın kendisini görmeyi beklemek: önce yedek dil denenir; ham anahtar yalnızca yedekte de metin yoksa
  görünür.
- Dolaşılabilir yerine tek bir metin vermek: metin karakter karakter dolaşılır.
