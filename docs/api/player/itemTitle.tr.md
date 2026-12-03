`itemTitle(item)`, bir çalma listesi satırının bir ortam öğesi için gösterdiği başlığı döndürür: `title` değeri, yoksa `src` adresinden alınan dosya adı.

## Ne zaman kullanılır

- `Playlist`'in gösterdiğiyle uyuşması gereken kendi liste, bildirim ya da "şimdi çalıyor" etiketiniz.
- Başlıksız bir yüklemenin de okunur bir ada sahip olması için yedek olarak.
- Tam "sanatçı - başlık" satırı için değil: yalnız başlığı verir.

## Parametreler

- `item`: bir `MediaItem` (`{ src, title?, artist?, ... }`).

## Dönüş değeri

Bir metin. `item.title` boş değilse olduğu gibi döner. Aksi halde `item.src` adresinin sorgusuz ve `#` kısmı olmadan, URL çözülmüş son yol parçası kullanılır (`"/media/Yaz%20Gecesi.mp3?x=1"`, `"Yaz Gecesi.mp3"` verir). Adresten bir şey alınamazsa adresin kendisi döner.

## Örnek

```tsx
import { itemTitle } from "march/player";

itemTitle({ src: "/media/a.mp3", title: "Yaz Gecesi" }); // "Yaz Gecesi"
itemTitle({ src: "/media/Yaz%20Gecesi.mp3?x=1" }); // "Yaz Gecesi.mp3"

export const Queue = (p: { items: { src: string; title?: string }[] }) => (
  <ol>{p.items.map((it) => <li>{itemTitle(it)}</li>)}</ol>
);
```

## Sık yapılan hatalar

- Uzantının kaldırılmasını beklemek: dosya adı `.mp3` ile kalır.
- `src` ya da `title` olmayan bir öğe vermek: boş ya da tuhaf bir metin alırsınız; her öğeye bir `src` verin.
