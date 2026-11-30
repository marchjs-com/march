`LiveFeed`, canlı bir etkinlik duvarıdır: yeni öğeler üstten gelir ("Elif Kadıköy akşam koşusuna katıldı", "Berlin'den yeni
sipariş"), en eskiler ayrılır ve sayfa yaşıyormuş gibi görünür. Gerçek veriyle (bir soketten ya da store'dan
güncellediğiniz liste) ya da birkaç saniyede bir yeni öğe çeken bir işlevle çalışır; gösterecek gerçek trafik yokken
bir pazarlama sayfasının kullanımın nasıl hissettirdiğini göstermesi böyle olur.

## Ne zaman kullanılır

- Bir açılış ya da pano sayfasında, birkaç yakın olayın olduğu "şu an ne oluyor" şeridi: **LiveFeed**.
- Tek bir değişen sayı: `LiveCounter` ya da `Counter`.
- Kullanıcının okuyup işlem yapabileceği, kaydırılabilir eksiksiz geçmiş: normal bir `For` listesi, `Feed` ya da tablo.
  LiveFeed yalnız `max` öğe tutar.
- Kayan logolar: `variant="marquee"` ile `LogoCloud`.

## Nasıl çalışır

Öğeler `{ id, title, body?, avatar?, meta?, color? }` biçimindedir. `id` benzersiz olmalıdır: zaten gösterilen bir `id`
yok sayılır.

Besleme yolları:

- **`items`**: reaktif bir liste, en yenisi başta. Yeni bir ilk öğe belirince akış onu kaydırarak sokar. İlk çalışma,
  orada olanı animasyonsuz çizer.
- **`next`**: bir yeni öğe döndüren (ya da hiçbir şey) işlev. Başlangıçta akışı doldurmak için `max` kez çağrılır
  (animasyonsuz; böylece akış ilk boyamadan itibaren son boyutundadır ve asla büyümez), sonra akış ekrandayken,
  duraklatılmamışken ve üzerine gelinmemişken her `every` ms'de (varsayılan 2400) çağrılır. `first` ilk çağrıdan önceki
  beklemeyi kısaltır.

Ziyaretçinin gördüğü:

- Yalnız `max` öğe (varsayılan 5) tutulur; fazlasının en eskisi `leave` hareketiyle ayrılır.
- `variant="list"` (varsayılan) en yenisi üstte satırlardır; `variant="wall"` kartlardan bir ızgaradır.
- Yeni öğe `enter` ile gelir (varsayılan `flip`), çevresinde rengiyle bir halka parlar (`glow`) ve diğerleri yeni yerlerine
  kayar (`move={false}` onları zıplatır). `enter` / `leave` bir hazır ayar adı (bkz. `FEED_ENTER` ve `FEED_LEAVE`),
  `"none"` ya da kendi `{ keyframes, duration?, easing? }` değerinizi alır. Azaltılmış hareket değişiklikleri hareketsiz
  gösterir.
- **Duraklatma.** Hareket eden içerik durdurulabilmelidir: işaretçi ya da klavye odağı içindeyken akış durur
  (`pauseOnHover={false}` kapatır) ve hap biçimli "Live · pause" düğmesi onu açıp kapatır (`pausable={false}` düğmeyi
  gizler; `pauseLabel`, `resumeLabel` metinleri değiştirir; `pulse={false}` atan noktayı kaldırır). Ekran dışındayken hiç
  çekmez.
- Her öğe bir `ListRow`'dur (`avatar` metniyle bir `Avatar`, yoksa bir durum noktası; `title`, `body` ve `meta`).
  `renderItem(item)` satırın ya da kartın içini değiştirir; liste öğesi, hareketi ve parıltı kalır.
- **Duyurma.** `live="polite"` ekran okuyucuların yeni öğeleri duyurmasını sağlar; varsayılan `"off"` yoğun bir akışı
  sessiz tutar.

## Prop'lar

- `items`, `next`, `every`, `first`, `max` — veri ve temposu.
- `variant`, `enter`, `leave`, `glow`, `move` — görünüm ve hareket.
- `renderItem` — bir öğe için özel içerik.
- `pausable`, `pauseOnHover`, `pauseLabel`, `resumeLabel`, `pulse` — duraklatma davranışı.
- `label` (varsayılan "Live activity"), `live`, `class`.

## Örnek

```tsx
import { LiveFeed } from "march/landing";

const names = ["Elif", "Mert", "Ayşe", "Can", "Zeynep"];
const runs = ["Kadıköy evening run", "Bosphorus ride", "Sunday swim"];
let n = 0;

function Activity() {
  return <LiveFeed
    variant="list"
    max={5}
    every={2200}
    first={600}
    enter="drop"
    leave="fade"
    label="Recent activity"
    next={() => {
      n += 1;
      return {
        id: n,
        avatar: names[n % names.length]![0],
        title: `${names[n % names.length]} joined ${runs[n % runs.length]}`,
        meta: "now",
        color: n % 2 ? "brand-blue" : "brand-green",
      };
    }}
  />;
}
```

## Erişilebilirlik ve klavye

Akış etiketli bir `section`'dır; duraklatma düğmesi `aria-pressed` olan normal bir düğmedir, böylece insanlar hareketi
durdurabilir (WCAG 2.2.2). Akışın içindeki odak onu duraklatır. `live="polite"` vermedikçe duyuru kapalıdır; hızlı bir
akışta bundan kaçının. Azaltılmış harekette giriş hareketi atlanır.

## Sık yapılan hatalar

- `id`'leri yinelemek: `next` aynı `id`'yi iki kez döndürürse ikincisi hiçbir şey eklemez. Bir sayaç ya da olay kimliği
  kullanın.
- Hem `items` hem `next` vermek: ikisi de çalışır ve ikisi de öğe ekler. Birini seçin.
- `items` dizisini yerinde değiştirmek: yeni bir dizi atayın (`$events = [e, ...$events]`).
- Kullanıcıların önemli olayları okuyabileceği tek yer olarak kullanmak: `max` öğe tutar ve ilerler.
