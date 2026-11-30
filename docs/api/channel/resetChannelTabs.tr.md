`resetChannelTabs()`, uygulamanın diğer tarayıcı sekmeleriyle bağlantısını kapatır ve unutur. Testler için vardır:
`crossTab: true` kanallar, March'ın ilk kullanımda açtığı tek bir `BroadcastChannel` ile diğer sekmelerle konuşur. Sahte
bir `BroadcastChannel` kuran testin, March'ın onunla yeni bağlantı açmasına ihtiyacı vardır; bu çağrı onu sağlar.
Uygulama kodunda kullanılmaz.

## Ne zaman kullanılır

- `globalThis.BroadcastChannel`'i sahteyle değiştiren bir `crossTab` kanal birim testi: sahteyi kurduktan (ya da geri
  yükledikten) sonra **resetChannelTabs()** çağırın; sonraki kullanım onu alsın.
- Üretim kodunda asla: bağlantıyı kapatmak, sonraki kullanım yeniden açana kadar sekmenin mesaj almasını durdurur.

## Nasıl çalışır

March, `march:channels` adlı tek bir önbellekli `BroadcastChannel` tutar. `resetChannelTabs()` ona `close()` çağırır ve
önbelleği temizler. Bağlantı tembelce, sonraki `crossTab` kanal tanımlandığında ya da emit ettiğinde, o anda
`globalThis.BroadcastChannel` neyse onunla yeniden açılır. Kanal dinleyicilerine, sticky değerlere ve geçmişe dokunmaz.
`BroadcastChannel` olmayan ortamlarda (eski ortamlar, bazı test çalıştırıcıları) `crossTab` kanallar yerel gibi davranır.

## Örnek

```ts
import { channel, resetChannelTabs } from "march/channel";

class FakeBroadcast {
  static last: FakeBroadcast | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  posted: unknown[] = [];
  constructor(public name: string) { FakeBroadcast.last = this; }
  postMessage(data: unknown) { this.posted.push(data); }
  close() {}
}

(globalThis as any).BroadcastChannel = FakeBroadcast;
resetChannelTabs();                                    // forget the real one: the next use opens the fake

const theme = channel<string>("theme", { crossTab: true, sticky: true });
theme.emit("dark");
console.log(FakeBroadcast.last?.posted);               // the message that would go to other tabs
```

## Sık yapılan hatalar

- Sahteyi kurmadan önce çağırmak: sonraki kullanım yine eski nesneyle olurdu; kurduktan sonra çağırın.
- Uygulama kodunda sekmeler arası bağlantıyı "tazelemek" için çağırmak: hiçbir şeyi yeniden göndermez.
