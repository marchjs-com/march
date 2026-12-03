`ListenTogether`, `march/av/sync`'in yüzüdür: insanların birlikte, adım adım dinlemesini sağlar. Kimlerin dinlediğini avatarlarla, sunucuyla adımda olup olmadığınızı ("Eşzamanlı" ya da oynatma hızı sizi geri çekerken "+42 ms geride"), bir davet bağlantısını, "yalnız sunucu yönetir" anahtarını ve odadaki herkes için çubuğun üstünde yükselen bir tepki sırasını gösterir.

## Ne zaman kullanılır

- Dinleme partileri, birlikte izleme, paylaşılan çalma listeleri, çalışma odaları.
- Bir oynatıcının altında "arkadaşlar dinliyor" çubuğu.
- Tek kullanıcılı oynatıcı için gerekmez.

## Nasıl çalışır

Varsayılan olarak oda, aynı sitenin diğer sekmelerinden (`BroadcastChannel` ile) kurulur; sunucu olmadan deneyebilirsiniz. Cihazlar arası dinlemek için `transport`'a bir WebSocket adresi verin. `march/av/sync`'in `listenTogether()` işlevine dayanır; bileşen odayı kurar ve atar, ya da kendi `sync` odanızı verirsiniz (o zaman denetim sizde kalır). `onReady` odayı alır. Kişinin kendi adı ve avatarı `name` ve `avatar`'dan, oda `room`'dan gelir.

## Prop'lar

- `player`: Eşzamanlı tutulan oynatıcı (march/av); yoksa sessiz bir yedek (önizleme).
- `room`: Oda adı: aynı adı kullanan herkes birlikte dinler.
- `transport`: Bir kanal, WebSocket adresi ya da `{ send, listen }` (varsayılan: bu sitenin diğer sekmeleri).
- `sync`: listenTogether() ile başlattığınız oda.
- `name`: Adınız.
- `avatar`: Resminiz.
- `host`: Katılırken ev sahibi ol.
- `options`: Diğer listenTogether() seçenekleri.
- `max`: "+N" öncesi avatar sayısı (varsayılan 5).
- `status`: Eşzamanlama çipi: true, false ya da kendi düğümünüz.
- `invite`: Davet düğmesi (varsayılan true).
- `inviteUrl`: Davet bağlantısının açtığı sayfa (varsayılan geçerli adres).
- `hostControls`: Ev sahibinin "yalnız ev sahibi yönetir" anahtarı (varsayılan true).
- `reactions`: Tepki satırı: emojiler ya da false.
- `burst`: Tepkinin nasıl patladığı: kendi fonksiyonunuz ya da false.
- `announce`: Diğerlerinin tepkilerini sesli oku (varsayılan false).
- `motion`: Tepkiler yükselir; false sabit tutar.
- `labels`: Kendi metinleriniz.
- `onReaction`: Her tepkiyle çağrılır.
- `onReady`: Odayı alır.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { ListenTogether } from "march/player";

export const Party = (p: { player: any }) => (
  <ListenTogether player={p.player} room="friday-mix" name="Ada" />
);

// across devices, through your own WebSocket server
export const Remote = (p: { player: any }) => (
  <ListenTogether player={p.player} room="friday-mix" name="Ada" transport="wss://example.com/sync" />
);
```

## Sık yapılan hatalar

- `transport` olmadan cihazlar arası oda beklemek: varsayılan yalnız aynı tarayıcı ve sitenin sekmelerine ulaşır.
- Yanlışlıkla aynı `room` adıyla birkaç oda kurmak: hepsi aynı gruba katılır.
- Çalan oynatıcı olmayan bir oynatıcı vermek: eşzamanlama verdiğiniz oynatıcıyı yönlendirir.
