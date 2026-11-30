`ToastHost`, `toast()` iletilerinin göründüğü yığını çizer. Bildirim göstermek için ona ihtiyacın yoktur: uygulamada
yığın yoksa ilk `toast()` çağrısı sayfanın alt-son köşesine kendiliğinden bir tane yerleştirir. Köşeyi seçmek (mobil
düzen için üst orta, sohbet panelinin yanında alt baş), sınıf eklemek ya da yığını uygulamanın belirli bir bölümüne
koymak istediğinde kendi yığınını yerleştir.

## Ne zaman kullanılır

- Varsayılan alt-son köşe uygunsa: yapacak bir şey yok, `toast()` çağır.
- Başka bir konum ya da kendi sınıfların: uygulamanın köküne yakın bir yere bir kez **`<ToastHost position="…" />`**
  çiz.
- Kendi yığınını getirebilecek sayfaları barındıran bir kabuk (bir belge sitesi, IDE önizlemesi): kabuğa
  `<ToastHost fallback />` ver; bildirimleri yalnızca görünen başka bir yığın yokken gösterir.

## Nasıl çalışır

ToastHost, ortak bildirim listesi üzerinde anahtarlı bir `<For>` taşıyan bir `<div class="m-toasts">` çizer. Yığın
görüntü alanına sabitlenir, bildirimlerin arasındaki tıklamaları alttaki sayfaya geçirir ve 640px'e kadar geniş
ekranlarda tüm genişliğe yayılır. Yeni bildirimleri duyuran nazik (polite) canlı bölge odur. İşaretçi üzerindeyken ya da
odak içindeyken her bildirimin zamanlayıcısı durur.

Yığınlar ortak liste üzerinden uyuşur: belgede olan ve görünen (`checkVisibility` ile denetlenir) her yedek olmayan yığın
bildirimleri çizer; böyle bir yığın varken yedek yığınlar, otomatik olan da dahil, hiçbir şey çizmez. Yani bildirimler
belirdikten sonra kendi yığınını yerleştirmek sorun değildir: otomatik yığın boşalır, seninki devralır. Bir yığın
kaldırılınca (sahibi temizlenince) kaydını siler ve zamanlayıcılar devam eder.

## Prop'lar

- `position` — `"bottom-end"` (varsayılan), `"bottom-start"`, `"bottom-center"`, `"top-end"`, `"top-start"`,
  `"top-center"`. Start / end yazı yönünü izler (end İngilizcede sağ, Arapçada sol kenardır).
- `class` — yığına ek sınıflar (metin, dizi ya da nesne); reaktif olabilir.
- `fallback` — `true`: bildirimleri yalnızca görünen başka bir ToastHost yokken çizer.

## Örnek

```tsx
import { render } from "march";
import { ToastHost, toast, Button } from "march/ui";

function App() {
  return <main>
    <Button on:click={() => toast("Draft saved", { kind: "success" })}>Save draft</Button>
    {/* one stack for the whole app, at the top centre */}
    <ToastHost position="top-center" />
  </main>;
}

render(() => <App />, document.getElementById("app"));
```

## Erişilebilirlik ve klavye

Yığın `aria-live="polite"` ve `aria-relevant="additions"` taşır: bir bildirim belirdiğinde bir kez duyurulur. Tehlike
bildirimleri `role="alert"`'i kendileri taşır. İçerideki düğmelere Tab ile ulaşılır, odak oradayken bildirimler bekler.

## Sık yapılan hatalar

- Her sayfa bileşenine bir ToastHost koymak: görünen her yığın her bildirimi çizer, kullanıcı kopyalar görür. Köke
  yakın tek bir tane yerleştir.
- Yığını gizlenebilen bir bölüme koymak (kapalı bir sekme, daraltılmış bir panel): bildirimler yine eklenir ama kimse
  görmez. Her zaman görünen bir bölümde tut.
