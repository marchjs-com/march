`drag`, bir öğeyi işaretçi (fare/dokunma) ya da klavyeyle sürüklenebilir yapan bir eylemdir (`use:drag`). Kişi sürüklerken öğe
`transform: translate3d(x, y, 0)` ile onu izler; yerleşime dokunulmaz ve hareket ucuzdur. Bir eksenle ya da bir kutuyla
sınırlanabilir; bırakıldığında başladığı yere geri yaylanabilir. Sürüklenen öğeler otomatik olarak diğer her şeyin üstüne çıkarılır.

## Ne zaman kullanılır

- Taşınabilir kart, alt panel tutamacı, kendi çizdiğiniz kaydırıcı başparmağı, "silmek için kaydır" satırı: **drag**.
- Bırakma hedefleri, sıralama ya da veri aktarımı olan sürükle-bırak: `march/behaviors` ailesindeki davranışlar (`pointerDrag`,
  `draggable`); `drag` yalnızca tek bir öğeyi taşır.
- Öğeyi hareket ettirmeden fırlatma (flick) algılamak: aynı modüldeki `swipe`.

## Nasıl çalışır

`drag(el, options)` bir eylemdir: `<div use:drag={{ axis: "x" }} />`. March onu öğe oluşturulunca çalıştırır ve öğe kaldırılınca
döndürülen temizliği çalıştırır.

- **İşaretçi**: `pointerdown`'da işaretçi yakalanır, öğe `is-dragging` sınıfını alır ve `onStart({ x, y })` çağrılır. Her
  `pointermove` ofseti günceller (`bounds` ile sınırlanır) ve `onMove({ x, y, dx, dy })` çağırır. Bırakınca `onEnd({ x, y, vx, vy })`
  ofset ve piksel/milisaniye cinsinden hızla çağrılır.
- **Klavye**: öğe odaktayken ok tuşları onu 10 px (Shift ile 50 px) taşır ve `onMove` çağırır. Sıradan bir öğe sizin için sekme sırasına girer
  (`tabindex="0"` eklenir, eylem bitince geri alınır); ona ne olduğunu söyleyen bir rol ile etiket verin.
- **Yükseltme**: sürüklerken ve yaylanma bitene kadar öğe `m-dragging` sınıfını, yığınlama bağlamı (stacking context) oluşturan
  ataları `m-drag-lift` sınıfını alır; bunlar `--m-z-drag` değerine çıkar. Böylece sürüklenen öğe kardeş kartların, yapışkan
  çubukların ve diyalogların üstündedir. `overflow: hidden` olan bir ata yine de keser; alana yer bırakın.
- `touch-action` sizin için ayarlanır (yatay sürüklemede `pan-y`, dikeyde `pan-x`, aksi halde `none`); sayfa serbest eksende
  kaydırılabilir.
- Ofset, öğenin yerleşimdeki yerine göredir; sayfa koordinatlarına değil. `bounds` bu ofsetin piksel sınırlarıdır.

## Seçenekler

- `axis`: `"x"`, `"y"` ya da `"both"` (verilmezse varsayılan).
- `bounds`: ofsetin px cinsinden sınırları `{ left, right, top, bottom }` (eksik tarafta `-Infinity` / `Infinity`).
- `onStart`, `onMove`, `onEnd`: yukarıdaki geri çağrılar.
- `snapBack`: true ise bırakınca öğe başlangıca animasyonla döner (300 ms, `"easeOutBack"`).

## Örnek

```tsx
import { drag } from "march/motion";

function Dismissable(props: { onDismiss: () => void }) {
  return (
    <div
      role="group"
      aria-label="Notification, drag sideways or use arrow keys to dismiss"
      use:drag={{
        axis: "x",
        snapBack: true,
        // Close it when it is released far enough or fast enough
        onEnd: ({ x, vx }) => { if (Math.abs(x) > 120 || Math.abs(vx) > 0.8) props.onDismiss(); },
      }}
    >
      Message sent
    </div>
  );
}
```

## Sık yapılan hatalar

- Rol ve etiket vermemek: klavye kullanıcıları öğeye odaklanıp onu taşıyabilir, ama ne olduğunu söyleyen bir şey yoktur.
- Bir ataya `overflow: hidden` koyup sürüklenirken öğenin neden kesildiğine şaşırmak.
- Aynı öğeye kendi `transform`'unuzu yazmak: satır içi `transform` jestin elindedir; içeriği bir alt öğeye sarın.
- `bounds`'un sayfa koordinatları olmasını beklemek; başlangıç konumundan ofseti sınırlarlar.
