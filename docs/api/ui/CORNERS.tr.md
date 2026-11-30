`CORNERS`, sayfa genelindeki denetimlerin yerleştirilebildiği dört sayfa köşesinin salt okunur listesidir:
`["top-start", "top-end", "bottom-start", "bottom-end"]`, bu sırayla. Her öğe, `addCornerControl`, `cornerControls`
ve `CornerControls`'un `corner` prop'unun kabul ettiği `Corner` tipinin bir değeridir.

Adlar fiziksel değil mantıksaldır. `start` ve `end` sayfanın yazı yönünü izler: soldan sağa bir sayfada `top-end` sağ
üst köşedir, sağdan sola bir sayfada (`dir="rtl"`, Arapça, İbranice) sol üst köşedir. CSS `inset-inline-start` /
`inset-inline-end` kullanır; dil değişince köşeleri kendin yer değiştirmezsin.

## Ne zaman kullanılır

Bütün köşeleri dolaşman gerektiğinde: kullanıcının bir aracın nerede duracağını seçtiği bir ayar ekranı, depodan ya da
adresten gelen bir değeri doğrulamak ya da her köşe elementine bir şey yapmak (testler, geliştirici araçları). `Layout`
da `corners` prop'unun içeriğini yerleştirmek için `CORNERS`'ı dolaşır.

## Örnek

```tsx
import { CORNERS, addCornerControl, Badge, Button, type Corner } from "march/ui";

// a value read from settings: fall back to bottom-end when it is not a known corner
const saved = localStorage.getItem("chat-corner");
const chatCorner: Corner = CORNERS.includes(saved as Corner) ? (saved as Corner) : "bottom-end";

function ChatLauncher(props: { open: () => void }) {
  addCornerControl(chatCorner, <Button shape="pill" on:click={props.open}>Chat</Button>, 10);
  return null;
}

// a visual test: put a label in every corner (keep the removers to clean up)
const offs = CORNERS.map((c) => addCornerControl(c, <Badge>{c}</Badge>));
offs.forEach((off) => off());
```

## Sık yapılan hatalar

- `"bottom-right"` ya da `"top-left"` yazmak: bunlar köşe değildir; kabul edilen değerler yalnızca yukarıdaki dört addır.
- Diziyi değiştirmeye çalışmak: tipi `readonly`'dir ve bütün kütüphane onu paylaşır; önce kopyala (`[...CORNERS]`).
