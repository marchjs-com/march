`flatLayout()` şunu yanıtlar: sayfa şu an düz mü? Bir araç, sayfa düzenlenirken yerinde dursun diye düz kipi
`motion.flat(true)` ile açar (sayfa tasarımcısı tuvali için açar): hiçbir animasyon, geçiş ya da kaydırma efekti
çalışmaz ve kaydırmayla değişen her parça (sabitlenen bir hikâye, yatay kaydırıcı, kayan yazı, carousel) parçalarını
alt alta dizer; böylece her biri görünür, seçilir ve düzenlenir. Düzeni kaydırmayla değişen bir bileşen `flatLayout()`
okur ve `true` iken alt alta biçimini çizer.

## Ne zaman kullanılır

- Düzeni kaydırmaya ya da zamana bağlı bir bileşen yazıyorsanız (sabitlenir, kayar, döner): `flatLayout()` okuyun ve
  `true` iken her adımı alt alta çizin.
- Bir sayfayı düzenlemek için gösteren bir araç yapıyorsanız (tasarımcı, ekran görüntüsü aracı): `motion.flat(true)`
  ile açın, araç kapanınca `motion.flat(false)` ile kapatın.
- Yalnız animasyon yapıyorsanız gerekmez: sayfa düzken `reducedMotion()` da `true` olur, `animate` ve diğer
  yardımcılar zaten anında biter.

## Nasıl çalışır

Bir sinyal okur; `effect`, hesaplanan değer ya da JSX içinde çağrılırsa düz kip değişince o kod yeniden çalışır.
`true` iken `<html data-m-flat>` (düz kip hareketi de azalttığı için `data-m-reduced` da) eklenir ve ilk kullanımda
yüklenen küçük bir stil sayfası her yerde CSS animasyonlarını ve geçişlerini durdurur; bileşenler kendi alt alta
stillerini `:root[data-m-flat]` altında tutar. Düz kip kaydedilmez: araç kapatana dek sürer. Sıcak kodda abone olmadan
okumak için `motion.now.flat()` vardır.

## Dönüş değeri

`boolean`: sayfa düzken `true`.

## Örnek

```tsx
import { flatLayout } from "march/motion";

// kaydırmayla sabitlenip slayt çeviren bir gösteri; düzken her slayt alt alta görünür
function Steps(props: { steps: string[] }) {
  return () =>
    flatLayout() ? (
      <ol class="steps-stacked">{props.steps.map((s) => <li>{s}</li>)}</ol>
    ) : (
      <div class="steps-pinned">{props.steps.map((s) => <section>{s}</section>)}</div>
    );
}
```

## Sık yapılan hatalar

- Düzken adımları gizlemek: düz kip her parça aynı anda görünsün diye var; hepsini alt alta gösterin.
- Ziyaretçiler için bir uygulamada düz kipi açmak: o, sayfa düzenleyen araçlar içindir; daha az hareket isteyenler için
  `setReducedMotion` kullanın.
- Araç kapanınca kapatmayı unutmak: sayfa `motion.flat(false)` gelene dek durgun kalır.
