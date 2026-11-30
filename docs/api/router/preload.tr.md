`preload(to)` bir sayfanın (ve düzenlerinin) kodunu önceden yükler ve bir söz döndürür; böylece sonra oraya gitmek
indirmeyi beklemez. `prefetch`'ten farkı, modülleri belleğe de yüklemesidir: çalışmaya hazır olurlar.

## Ne zaman kullanılır

- Bir şey olmadan önce sıradaki sayfanın hazır olduğundan emin olmak gerekiyor: gecikmesiz başlaması gereken bir geçiş,
  anında gezinmesi gereken bir düğme: **preload**.
- Yalnızca ağ önbelleğini ısıtmak: daha ucuz olan `prefetch(to)`.
- Sıradan bağlantılar: `<Link>` zaten üzerine gelince önceden indirir.

## Nasıl çalışır

`to` bir rota yoludur. Yönlendirici eşleşen rotayı bulur; sayfayı ve düzenlerini paralel içe aktarır, daha önce
yüklenmiş modülü yeniden kullanır (ikinci çağrı bedavadır). Doğrudan `component` olarak verilen sayfalar hemen
tamamlanır. Dönen söz **asla reddedilmez**: hiçbir rotayla eşleşmeyen yol, yönlendiricinin olmaması ya da başarısız
içe aktarma hepsi bir şey döndürmeden tamamlanır; başarısız içe aktarma unutulur, böylece gerçek gezinme yeniden dener
ve hata görünümünü gösterir. Söz "yükleme bitti" der, "başardı" demez.

## Örnek

```tsx
import { preload, navigate } from "march/router";

async function openReport(id: number) {
  const to = `/reports/${id}`;
  // load the page while the "generating" animation plays, then go without a blank moment
  await Promise.all([preload(to), playIntroAnimation()]);
  await navigate(to);
}
```

## Sık yapılan hatalar

- Tamamlanan sözü sayfanın var olduğunun kanıtı saymak: bilinmeyen rotalar ve hatalar için de tamamlanır.
- "Belki lazım olur" diye çok sayfa önceden yüklemek: her biri gerçek kod indirir. Tahminler için
  `<Link prefetch>` ya da `prefetch` kullan.
