`dynamic(list, extra?)`, değere göre değişen bir maske kurar. Kredi kartı numarası klasik örnektir: American Express
numaraları 34 ya da 37 ile başlar ve 4-6-5 gruplanır, diğer kartlar 4-4-4-4. Kişi yazarken ilk rakamlar hangi düzenin
geçerli olduğunu belirler ve alan kendini yeniden biçimlendirir. Ülkeye göre telefon ve IBAN için de kullanılır.

## Ne zaman kullanılır

- Düzeni değerin başına bağlı olan alan: **dynamic**.
- Tek sabit düzen: `pattern`.
- Hazır kart, telefon ve IBAN maskeleri `march/mask/presets` içindedir; `dynamic` üzerine kuruludur.

## Parametreler

- `list` — `{ mask, match?, name? }` kayıtlarının dizisi ya da `(raw) => MaskSpec` işlevi.
  - `mask` — herhangi bir `MaskSpec` (desen metni, hazır maske…).
  - `match` — ham değerde denenen RegExp ya da `(raw) => boolean` işlevi. Eşleşen ilk kayıt kazanır. `match`'i olmayan
    kayıtlardan sonuncusu varsayılandır; hepsinin `match`'i varsa son kayıt kullanılır.
  - `name` — durumun etiketi (`"amex"`, `"TR"`); girdinin `state.name`'i olarak görünür.
- `extra` — geçersiz kılınacak kısmi `Mask` alanları: `hint`, `inputmode`, `autocomplete`, `dir`, `check`, `toValue`.
  Varsayılanları boş değer için seçilen maskeden gelir.

## Nasıl çalışır

Her değişiklikte girdi geçerli maskeyi `pick(raw)`'dan ister; biçimlendirme ve ekleme o maske üzerinden yapılır, yeni
değer başka maske seçerse ham karakterler ona yeniden yerleştirilir. Yapıştırılan metin önce ilk maskeyle, sonra
sonucun seçtiğiyle ayrıştırılır. `check` seçilen maskenin `check`'ini, yoksa `extra.check`'i kullanır.

## Örnek

```ts
import { dynamic } from "march/mask";

const card = dynamic([
  { match: /^3[47]/, mask: "9999 999999 99999", name: "amex" },   // 15 digits, 4-6-5
  { match: /^4/, mask: "9999 9999 9999 9999", name: "visa" },
  { mask: "9999 9999 9999 9999" },                                   // default
]);
card.format("371449635398431").text;   // "3714 496353 98431"
card.pick("4111").name;                // "visa"

// the same with a function
const zip = dynamic((raw) => (raw.length > 5 ? "99999-9999" : "99999"));
```

## Sık yapılan hatalar

- Varsayılan kaydı (`match`'siz kayıt) unutmak: hiçbiri eşleşmezse listenin son kaydı kullanılır; bu istemediğiniz bir
  düzen olabilir.
- Değeri ham değerden başka bir şeye göre seçmek: `match` ekrandaki metni değil, ham karakterleri (yazdığınız rakamlar) görür.
