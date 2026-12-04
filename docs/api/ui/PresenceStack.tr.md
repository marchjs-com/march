`PresenceStack`, şu an kimin burada olduğunu gösterir: üst üste binen bir avatar sırası; her avatar kişinin kendi
renginde, bir halka ve çevrimiçi, boşta, uzakta ya da çevrimdışı için bir noktayla gelir; ayrıca küçük bir yazıyor
balonu ve bir "görüntülüyor" ya da "düzenliyor" etiketi vardır. "+N" durumlara göre gruplanmış tam listeyi bir Takip et
düğmesiyle açar. İnsanlar katılınca zıplayarak girer, ayrılınca küçülerek çıkar.

## Ne zaman kullanılır

- Paylaşılan bir belgenin, panonun ya da görüşmenin üstündeki kafalar: buna başka kim bakıyor.
- Ortak çalışılan bir editörde birinin görünümünü takip etmek (`onFollow`).
- Sabit bir kişi grubu (bir ekibin üyeleri): **AvatarGroup** kullan; PresenceStack canlı durumla ilgilidir.

## Nasıl çalışır

İnsanlar `peers`'ten (`{ id, name, src?, state?, typing?, activity?, color? }[]`, canlı okunur) ya da `presence`
olarak verilen bir PresenceManager'dan gelir (eşlerinin `meta`'sı ad, src, typing, activity, color taşır;
`peersFromPresence()` bu eşlemeyi yapar). `sort={false}` olmadıkça mevcut olanlar önce gelir. İlk `max` (4) kişi
gösterilir, gerisi "+N" arkasındadır.

Avatarlar id ile anahtarlanır: durum değişince aynı avatar güncellenir ve halkası çapraz geçişle değişir; katılım
zıplayıp kayarak girer; ayrılma küçülerek çıkar ve animasyon bitince kaldırılır. Renk, id'nin eş paletine kararlı bir
özetidir; LiveCursors ve Comment de aynı paleti kullanır.

## Prop'lar

- `peers` ya da `presence`; `max`, `size`, `layout` (`"stack"` ya da adlı `"row"`), `sort`.
- `palette`, `colorOf`; parçalar `ring`, `dot`, `typing`, `tag`, `more`, `row` (her biri true, false ya da kendi
  çizimin).
- `following`, `onFollow`, `onPeerClick`, `onOpenChange`, `announce`, `labels`.
- `motion`, `enter`, `leave`, `change`, `appear` — her animasyon kapalı, bir hazır ayar, zamanlama ya da kendi
  işlevin.

## Örnek

```tsx
import { PresenceStack } from "march/ui";
import { presence } from "march/managers/presence";

function DocHeader() {
  let $follow: string | null = null;
  return <PresenceStack presence={presence()} max={5} following={$follow}
    onFollow={(p) => { $follow = p?.id ?? null; }} announce />;
}
```

## Sık yapılan hatalar

- Her güncellemede aynı kişi için yeni `id`'ler: avatar ayrılıp yeniden katılır. Id'leri kararlı tut.
- Takip et'in görünümü taşımasını beklemek: `onFollow` kimi takip edeceğini söyler; kaydırmak ya da görünüm alanını
  taşımak sana aittir.
