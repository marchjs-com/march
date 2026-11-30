`navigating()` yönlendirici yeni bir sayfaya geçmekle meşgulken `true` olan reaktif bir mantıksal değerdir: tembel parçayı
yüklerken, koruyucuları çalıştırırken, düzeni beklerken. Kendi yükleme göstergeni çizmek için kullanılır.

## Ne zaman kullanılır

- Genel meşgul göstergesi, içerik alanını soluklaştırma, sayfa yüklenirken devre dışı bir "Yeni" düğmesi:
  **navigating()**.
- İnce ilerleme çubuğu ve tıklanan bağlantının dönen göstergesi zaten vardır: gezinme 150 ms'den uzun sürünce
  yönlendirici onları kendisi gösterir; varsayılan görünüm için buna nadiren ihtiyaç olur.
- Biten bir değişikliğe bir kez tepki vermek: `onRouteChange()`.

## Nasıl çalışır

İçerideki bir sinyali okur; bu yüzden JSX'te ya da bir etkide çağırmak ona abone olur. Gezinme başlarken (sayfa hazır
olmadan) `true`, sayfa gösterilince, gezinme başarısız olunca ya da daha yeni bir gezinme onun yerine geçince `false`
olur. Bayrak ilk 150 ms dahil tüm gezinmeyi kapsar; hızlı gezinmelerde göz kırpar. Görünür bir şey gösteriyorsan kendi
kısa gecikmeni ekle. Katman katman meşgul durumu outlet'lerde `aria-busy` olarak da vardır.

## Örnek

```tsx
import { navigating, Router } from "march/router";

function Shell() {
  return <div>
    {/* a quiet overlay while the next page is loading */}
    <div class="busy-dim" hidden={() => !navigating()} />
    <Router />
  </div>;
}
```

## Sık yapılan hatalar

- Bir kez okuyup (`const busy = navigating()`) güncelleme beklemek: izlenen yerde çağır; örneğin JSX'te
  `hidden={() => !navigating()}`.
- Her anlık gezinmede dönen gösterge göstermek: yükleme ne kadar kısa olursa olsun tüm süre boyunca `true`'dur.
