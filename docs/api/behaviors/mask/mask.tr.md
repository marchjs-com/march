`mask`, kullanıcının bir `<input>`'a yazdığını yazarken biçimlendiren bir eylemdir (action): telefon `(555) 123 45 67`,
kart numarası dörtlü gruplar, tarih `31/12/2026` olarak. Kalıba uymayan karakterler reddedilir, imleç kullanıcının
beklediği yerde kalır ve reddedilen karakter alanı kısa bir yan sallamayla titreştirir; böylece kullanıcı tuşun
duyulduğunu ama kabul edilmediğini görür. İşi `march/mask` motoru yapar; bu davranış onu `use:` ile bir girdiye bağlar.

## Ne zaman kullanılır

- Sabit biçimi olan sade bir `<input>` (telefon, kart, IBAN, posta kodu, plaka, tarih, saat): **use:mask**.
- `TextInput` bileşeni: aynı şeyi `mask` prop'u olarak alır; eylemi kendiniz kullanmazsınız.
- Serbest metin ya da yazdıktan sonra doğruladığınız değer: maske yok; kullanıcı alandan çıkınca hatayı gösterin.
- Maske kurmak ya da birleştirmek, değeri girdi dışında (tablo hücresi, sunucu) biçimlendirmek: `march/mask` modülü
  (`formatMask`, `unmask`, `cardNumber()` gibi hazır maskeler).

## Nasıl çalışır

`mask(el, arg)`, maskeleme motorunu girdiye bağlar ve temizleme fonksiyonunu döndürür. `arg` ya yalın bir maske ya da
`mask` anahtarı olan bir seçenek nesnesidir:

- **Maske**: kalıp metni (`"(999) 999 99 99"`: `9` rakam, `a` harf, `A` büyük harf, `*` harf ya da rakam; başka her şey
  kullanıcının yazması gerekmeyen sabit karakterdir), metin ve RegExp dizisi, derlenmiş maske ya da hazır maske
  (`phoneTR()`, `cardNumber()`…) ya da `{ mask, …kalıp seçenekleri }` nesnesi.
- `mask` bir maskenin **sinyali** de olabilir: değişince alan maske değiştirir ve girilmiş rakamları sığdıkları
  yerlerde korur (telefon biçimini değiştiren ülke seçici).

Seçenekler (`mask` dışında) motorunkilerdir:

- `placeholder` — `"lazy"` (varsayılan: sabit karakterler yazdıkça çıkar), `"eager"` (tüm şablon görünür, `(___)
  ___`), `"ghost"` (lazy gibi; kalanını çağıran soluk çizer) ya da `"none"`.
- `value` — `onChange`'in aldığı: `"raw"` (varsayılan, yalnız yazılan karakterler: `5551234567`), `"masked"` (alan metni)
  ya da `"parsed"` (sayı ve tarih maskelerinde sayı ya da ISO tarih).
- `onChange(value, state)`, `onComplete(state)` (zorunlu yuvaların tümü az önce doldu), `onReject(text, state)`
  (karakterler reddedildi), `onUpdate(prev, next, cause)` (her değişiklikten sonra).
- `history` — alanın kendi geri al / yinele geçmişi (varsayılan true).
- `motion` — reddedilme sallaması: `false` kapatır, `(el) => …` fonksiyonu kendi animasyonunuzu oynatır. Kullanıcı azaltılmış
  hareket tercih ediyorsa sallama atlanır.
- `ref(controller)` — denetleyiciyi alır: `state()`, `set(value)`, `setMask(spec)`, `undo()`, `redo()`, `mask()`,
  `destroy()`.

Yazmayı, silmeyi, yapıştırmayı, Android klavyelerini (`beforeinput`) ve IME girişini işler; tuş işleyicisi
yazmazsınız.

## Örnek

```tsx
import { mask } from "march/behaviors/mask";
import { cardNumber } from "march/mask/presets";

function Payment() {
  let $phone = "";
  let $complete = false;
  return <form>
    {/* a pattern: the digits the user typed (raw) arrive in onChange */}
    <input type="tel" inputmode="numeric" placeholder="(555) 123 45 67"
      use:mask={{ mask: "(999) 999 99 99", onChange: (raw) => { $phone = String(raw); }, onComplete: () => { $complete = true; } }} />
    {/* a preset, with the whole template visible and no shake */}
    <input inputmode="numeric" autocomplete="cc-number"
      use:mask={{ mask: cardNumber(), placeholder: "eager", motion: false }} />
    <button disabled={!$complete}>Pay</button>
  </form>;
}
```

## Sık yapılan hatalar

- Rakamları isterken sunucuya maskeli metni göndermek: `onChange`'in varsayılan değeri `"raw"`'dır; biçim lazımsa
  `value: "masked"` seçin.
- Metin dışı girdilerde (`type="number"`, `type="date"`) kullanmak: onları tarayıcı yönetir; `inputmode` ile
  `type="text"` kullanın.
- Kalıbı değiştirmek için girdiyi baştan çizmek: `mask` olarak sinyal verin ya da denetleyicide `setMask` çağırın.
- Maskeli alanı doğrulanmış saymak: tamamlanmış değerler ve blur durumu `state().error` içindedir.
