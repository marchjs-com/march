`beforeLeave(check)` bir sayfanın, kullanıcı ayrılmadan önce "emin misin?" diye sormasını sağlar. Kullanıcıyı sayfada
tutmak için `false` (ya da `false` veren bir söz) döndüren bir fonksiyon kaydedersin: kaydedilmemiş değişikliği olan
formlar için tipik.

## Ne zaman kullanılır

- Kaydedilmemiş işi olan sayfa (editör, uzun form): **beforeLeave**.
- Yetkisi olmayan herkes için bir rotayı kapatmak: onun yerine rotanın ya da yönlendiricinin `guard`'ı; `guard` bir
  sayfaya *girilip girilemeyeceğine*, `beforeLeave` bu sayfadan *ayrılıp ayrılamayacağına* karar verir.

## Nasıl çalışır

Denetim, yönlendiricinin kullanıcı geçerli sayfadan şu yollarla ayrılırken baktığı bir listeye eklenir:

- farklı bir yola `navigate()` ya da `<Link>` tıklaması (aynı yolun yalnızca sorgusunu değiştirmek sorulmaz;
  `navigate(…, { force: true })` denetimleri atlar);
- tarayıcının Geri ve İleri düğmeleri (hayır dersen adres geri konur);
- sekmeyi kapatmak ya da yenilemek: burada tarayıcı kendi genel uyarısını gösterir ve denetim **eşzamanlı** olarak düz
  bir `false` ile yanıt vermelidir; tarayıcı söz beklemez.

Denetimler sırayla çalışır; ilk `false` gezinmeyi durdurur. Asenkron olabilirler; Dialog bileşeninden kendi
`confirm()` penceresini gösterip yanıtını döndürebilirsin. Bir bileşenin ya da etkinin içinde kaydedilirse denetim, sahibi
yok edilince (sayfa kalkınca) kendiliğinden silinir; daha erken silmek için döndürdüğü `off()` fonksiyonu vardır. Hiçbir
sahibin dışında `off()`'u kendin çağırmalısın.

## Örnek

```tsx
import { beforeLeave } from "march/router";
import { confirm } from "march/ui";

function Editor() {
  let $text = "";
  let $saved = "";
  const dirty = () => $text !== $saved;
  // asks only while there are unsaved changes; the dialog's answer decides
  beforeLeave(() => !dirty() || confirm({ title: "Discard changes?" }));
  return <textarea value={$text} on:input={(e: Event) => { $text = (e.target as HTMLTextAreaElement).value; }} />;
}
```

## Sık yapılan hatalar

- Kalmak için `undefined`/`true` döndürmek: yalnızca `false` kalmayı sağlar.
- Asenkron denetimin sekme kapatmayı engellemesini beklemek: yalnızca eşzamanlı `false` engeller.
- Tekrar tekrar çalışan bir fonksiyonda kaydetmek: her çağrı bir denetim daha ekler (yalnızca sahibiyle silinir).
