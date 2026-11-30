`accent`, uygulamanın o anki vurgu rengini tutan bir sinyaldir: kendi `color` değeri olmayan her bileşenin (ana
düğmeler, odak halkaları, bağlantılar, etkin gezinti öğesi, dolgular) kullandığı tek renk. Değeri `"brand-green"` gibi
bir renk belirteci ya da `"primary"` olur; `"primary"` "temanın kendi rengi, geçersiz kılma yok" demektir. Mevcut seçimi
göstermek için okuyun (menüde bir onay işareti gibi), değiştirmek için `setAccent()` kullanın, `accent.set()` kullanmayın.

## Ne zaman kullanılır

- Kendi ayarlar ekranınızda hangi vurgunun etkin olduğunu göstermek: efekt ya da JSX içinde `accent() === "brand-blue"`.
- Kullanıcıya seçtirmek: hazır bir renk örnekleri menüsü olan **AccentPicker**; bu sinyali sizin yerinize okur ve yazar.
- Vurguyu koddan değiştirmek ("Turuncu" düğmesi, hazır ayar): `setAccent(token)` çağırın.
- Tüm görünümü (yüzeyler, yazı tipleri, açık / koyu) değiştirmek vurgu değil temadır; `setColorTheme()` ya da `setTheme()` kullanın.

## Nasıl çalışır

`accent` sıradan bir March sinyalidir; JSX ya da efekt içinde okumak değişime abone olur. Modül yüklenirken oluşur ve
`localStorage`'ta `m.accent` anahtarıyla hatırlanan seçimle başlar (hiçbir şey kayıtlı değilse `"primary"`). Varsayılan
dışı bir renk hatırlanmışsa ilk boyamadan önce hemen `<html>`'e uygulanır, yani eski rengin kısa süre görünmesi olmaz.

Sinyal yalnız seçimi tutar. Onu yazan, kaydeden ve `<html>` üzerine `data-m-accent` koyan `setAccent()`'tir; `accent.css`
temanın tüm primary renk ailesini o belirtece bağlar, böylece bileşenler yeniden çizilmeden CSS değişkenleriyle güncellenir.

## Örnek

```tsx
import { Button, accent, setAccent } from "march/ui";

// A custom accent control: the pressed button is the active accent
function OrangeOrGreen() {
  return (
    <div>
      <Button pressed={() => accent() === "brand-orange"} on:click={() => setAccent("brand-orange")}>Orange</Button>
      <Button pressed={() => accent() === "brand-green"} on:click={() => setAccent("brand-green")}>Green</Button>
      <Button on:click={() => setAccent(null)}>Theme colour</Button>
    </div>
  );
}
```

## Sık yapılan hatalar

- `accent.set("brand-blue")` diye doğrudan çağırmak. Sinyal değişir ama hiçbir şey kaydedilmez ve `<html data-m-accent>`
  güncellenmez; sayfa renk değiştirmez. Her zaman `setAccent()` kullanın.
- Seçim yokken `accent()` değerinin `null` olmasını beklemek. Değer `"primary"`dir.
- Bir bileşene `color` verip vurgunun onu ezmesini beklemek. Bileşenin kendi `color` değeri üstündür; vurgu yalnız renk
  verilmeyen yerleri doldurur.
