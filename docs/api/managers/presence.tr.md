`presence()`, varlık yöneticisinin örneğini döndürür: "kullanıcı burada mı?" sorusunun cevabı, tek bir tepkisel değer
olarak. March'ın zaten izlediği üç sinyali birleştirir: sayfanın görünürlüğü, kullanıcının son girdisi ve ağ bağlantısı.
Sonuç tek bir durumdur: `"active"`, `"idle"`, `"away"` ya da `"offline"`. Sohbet uygulamaları, ortak düzenleyiciler ve
panolar bunu yeşil nokta göstermek, pahalı yenilemeleri durdurmak ya da sunucuya bu kişinin uzaklaştığını bildirmek için
kullanır.

## Ne zaman kullanılır

- Kullanıcının kendi durumunu göstermek ya da uzaktayken işi durdurmak: `presence().state()`.
- Kullanıcının uygulamanın herhangi bir açık sekmesinde olup olmadığını bilmek: `overall()`.
- Başkalarının durumunu bir soketten göstermek: `setPeer` / `peers()`.
- Yalnızca "bir süredir girdi yok": boşta yöneticisi (`idle()`); yalnızca sekme görünürlüğü: pencere yöneticisi.

## Nasıl çalışır

Bu sekmenin `state()` değeri şu sırayla hesaplanır: ağ yoksa `"offline"`; sekme gizliyse `"away"`; boşta yöneticisinin
süresince girdi yoksa `"idle"`; aksi halde `"active"`. `since()` son değişim anıdır. Varlık yöneticisi başlayınca boşta ve
pencere yöneticileri de başlar.

Aynı uygulamanın sekmeleri pencere yöneticisi üzerinden konuşur: her sekme durumunu yayınlar, yeni açılan sekme
diğerlerinin durumunu sorar. `tabs()` diğer canlı sekmeleri listeler; `overall()` bu sekme ve onlar arasında en "mevcut"
durumdur (`active` > `idle` > `away` > `offline`). Yani B sekmesinde okuyan kullanıcı, A sekmesi gizli diye boşta
sayılmaz. Vazgeçmek için `shareTabs: false`.

`peers()` başka insanları tutar. Yönetici sunucunla kendisi konuşmaz: sen `setPeer(id, state, meta?)` ile beslersin,
`removePeer(id)` ile çıkarırsın. Bir kişinin durumu aynı kaldıkça `since` değeri de aynı kalır.

Sunucuya bildirmek için `report(state, { tab, since })` ver. `overall()` değişince, sonra `report` ayarlıysa her
`heartbeat` ms'de bir (varsayılan 30 000; `0` = yalnızca değişimde) çağrılır.

Olaylar: `presence:change` (`{ state, overall }`), `presence:peer` (`{ id, state }`).

## Yapılandırma

`report` (varsayılan `null`), `heartbeat` (30 000), `shareTabs` (true); `configurePresence` ile ayarlanır.

## Örnek

```tsx
import { presence, configurePresence } from "march/managers";

configurePresence({ report: (state) => socket.send(JSON.stringify({ type: "presence", state })), heartbeat: 30_000 });

// Someone else's state arrives from the server
socket.on("presence", (p) => presence().setPeer(p.userId, p.state, { name: p.name }));

export function Roster() {
  const p = presence();
  return (
    <ul>
      <li>You: {p.overall()}</li>
      <For each={p.peers}>{(peer) => <li>{peer().meta?.name as string}: {peer().state}</li>}</For>
    </ul>
  );
}
```

## Sık yapılan hatalar

- Birden çok sekmesi olan kullanıcı için "burada mı" sorusuna `state()` ile bakmak: `overall()` kullan.
- `report` olmadan varlığın gönderilmesini beklemek: tarayıcıdan kendiliğinden hiçbir şey çıkmaz.
- Ayrılan kişiler için `removePeer` çağırmamak: `peers()` içinde kalırlar.
