`NotificationCenter`, bir uygulamanın üst çubuğundaki çan ve arkasındaki her şeydir: yuvarlanan ve zıplayan bir
okunmamış rozeti, yeni bir şey gelince sallanan bir çan ve filtre sekmeleri, gün grupları, en yeni öğenin altında
yığılan konular, okunmamış noktaları, hızlı araçlar (oku, arşivle, sessize al, ertele), dokunmatikte kaydırma, Kabul et
gibi satır içi eylemler, sonsuz yükleme, boş durum ve sessiz saatlerle tür ve kanal başına bir ayar bölmesi olan bir
panel.

## Ne zaman kullanılır

- Uygulama içi bildirimler: beğeniler, yorumlar, bahsetmeler, takipler, davetler, sistem iletileri.
- Az önce olan bir şey hakkında kısa ömürlü bir ileti: **Toast**. Sayfadaki bir şerit: **Alert**.
- Aynı listenin tam sayfa hali: `inline` paneli çan olmadan sayfaya koyar.

## Nasıl çalışır

Ona `items` ver (`{ id, kind?, actors?, title?, text?, body?, time, read?, thread?, actions? }[]`) ve geri
yazabilsin diye `bind:items` (ya da bir sinyal) kullan; ya da NotificationManager gelen kutusunu göstermek için
`source="manager"` ver. Öğeler en yeniden eskiye sıralanır ve güne göre gruplanır (Bugün, Dün, Bu hafta, Daha eski).
Aynı `thread`'in öğeleri en yeninin altında yığılır ("+3 daha").

- **Yazma.** Bir öğeyi açmak, okundu / tümü okundu, arşivle, konuyu sessize al, ertele ve satır içi eylemlerin hepsi
  görünümü hemen değiştirir ve kancanı çağırır (`onRead`, `onReadAll`, `onArchive`, `onMute`, `onSnooze`,
  `onAction`); reddedilen bir promise değişikliği geri alır.
- **Yükleme.** `loading` iskelet satırlar gösterir; liste sonu görünüme girince `loadMore` çağrılır.
- **Küçük ekranlar.** `narrow` (640 px) altında panel bir açılır pencere yerine alttan açılan bir sayfa olur.
- **Yeni gelenler.** Çan sallanır, rozet zıplar ve ekran okuyucular "3 yeni bildirim" duyar (gruplanmış).

## Prop'lar

- Veri: `items`, `setItems`, `source`, `loading`, `loadMore`, `hasMore`.
- Panel: `inline`, `open`, `setOpen`, `defaultOpen`, `onOpenChange`, `narrow`, `placement`, `closeOnOpen`.
- Liste: `filters`, `filter`, `onFilterChange`, `groupBy`, `groupLabel`, `stack`, `kinds`, `tools`, `swipe`,
  `snoozeFor`.
- Kancalar: `onOpen`, `onRead`, `onReadAll`, `onArchive`, `onMute`, `onSnooze`, `onAction`.
- Ayarlar: `preferences`, `setPreferences`, `onPreferencesChange`, `channels`, `quietHours`.
- Parçalar ve metinler: `bell`, `badge`, `badgeMax`, `header`, `footer`, `empty`, `renderItem`, `labels`, `color`.
- `announce`, `announceDelay`, `motion`, `animations` (`enter`, `leave`, `move`, `badge`, `bell`, `dot`, `expand`,
  `pane`).

## Örnek

```tsx
import { NotificationCenter } from "march/ui";

function TopBarBell() {
  let $items = notificationsFromServer();
  return <NotificationCenter bind:items={$items} onOpen={(n) => router.go(n.href)}
    onReadAll={() => api.readAll()} onArchive={(n) => api.archive(n.id)} loadMore={() => api.older()} />;
}
```

## Sık yapılan hatalar

- `setItems` olmadan düz bir dizi: değişiklikler içeride kalır; verin takip etmeliyse `bind:items` kullan.
- Kararsız id'ler: öğeler id ile anahtarlanır; yeni id'ler giriş animasyonunu yeniden oynatır ve yığınları bozar.
- `renderItem` içine bütün bir sayfa koymak: öğeleri kısa tut; ayrıntıları `onOpen` ile aç.
