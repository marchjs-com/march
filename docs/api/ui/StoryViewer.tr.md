`StoryViewer`, hikâyeleri Instagram ya da WhatsApp gibi tam ekran gösterir: bir seferde tek görsel, hikâye gösterilirken
dolan üst ilerleme çubukları, kişinin adı ve zamanı, altta isteğe bağlı yanıt alanı ve kalp, ayrıca hikâyeler ve kişiler
arasında gezinme hareketleri. Bir `Dialog`'dur; yani odağı hapseder, arkadaki sayfayı kilitler ve Esc ile kapanır.
Ona hikâyeleriyle birlikte kişi listesini (gruplar) verirsin; o oynatır ve izleyicinin ne yaptığını sana bildirir.

## Ne zaman kullanılır

- Hikâye halkalarından tam ekran oynatıcı açan kişi sırası: **StoryViewer** (bir **StoryRing**'den ya da
  **ProfileHeader**'ın `onAvatar`'ından aç).
- Otomatik oynatma ve ilerleme olmadan tek görseli büyük göstermek: **MediaLightbox**.
- Sayfa içinde bir görsel kaydırıcısı: **Carousel**.

## Nasıl çalışır

`open` (boolean ya da erişimci) diyaloğu gösterir ya da gizler, `onClose` ise gizlemeni nasıl istediğidir: kapat düğmesi,
Esc, hikâyeyi aşağı sürüklemek ya da son hikâyenin bitmesi onu çağırır. `open` sinyalini orada false yapmalısın.

`groups`, `{ id, name, avatar?, items }` listesidir ve her öğe `{ id, src, alt?, time?, caption?, duration? }`'tur
(`duration` ms). `start`, önce açılacak gruptur: sıra ya da `id` (varsayılan 0). Görüntüleyici açılırken okunur; bu yüzden
`open`'dan önce ayarla.

- **Oynatma.** Her hikâye kendi `duration`'ı kadar, o yoksa görüntüleyicinin `duration` prop'u kadar (varsayılan 6000 ms)
  gösterilir; çubuk dolunca sıradaki hikâyeye, sonra sıradaki kişiye geçer, son hikâyeden sonra kendini kapatır. Sıradaki
  görsel önceden yüklenir.
- **Hareketler ve tuşlar.** Görselin ilk üçte birine dokunmak geri, başka her yerine dokunmak ileri götürür (sağdan sola
  sayfalarda aynalanır). Basılı tutmak duraklatır, bırakmak devam ettirir. Yatay kaydırma kişiyi bir geçişle değiştirir;
  aşağı sürüklemek hikâyeyi küçültür ve bir eşikten sonra kapatır. Sol / Sağ oklar ilerletir, Boşluk duraklatır, Esc
  kapatır.
- **Duraklatma kaynakları.** Basılı tutmak, duraklat düğmesi (ya da Boşluk) ve yanıt alanına yazmak ayrı ayrı duraklatır;
  yalnızca hiçbiri etkin değilken oynar.
- **Görüldü.** `onSeen(group, item)` her hikâye gösterildiğinde çağrılır: verinde orada görüldü olarak işaretle.
- **Yanıt ve beğeni.** Alt çubuk yalnızca işleyici verirsen vardır: `onReply(group, item, text)` yanıt alanını ve gönder
  düğmesini gösterir (gönderince kısa bir "Sent" notu çıkar, `sentNote={false}` gizler), `onLike(group, item, liked)`
  kalbi gösterir. `liked(group, item)` kalbe bir hikâyenin zaten beğenilip beğenilmediğini söyler.

## Prop'lar

- `open`, `onClose`, `groups` — zorunlu.
- `start`, `duration` — ilk grup ve varsayılan hikâye süresi.
- `onSeen`, `onReply`, `onLike`, `liked` — geri çağrılar, yukarıya bak.
- `progress`, `avatar`, `time`, `pauseButton`, `closeButton`, `arrows`, `sentNote` — parçaları gösterir ya da gizler
  (hepsi varsayılan true). Gizlenen düğmelerin hareketleri ve tuşları çalışmaya devam eder.
- `labels` — kendi metinlerin: `dialog`, `play`, `pause`, `close`, `previous`, `next`, `like`, `send`, `sent`,
  `reply(group)`, `replyPlaceholder(group)` ve `status(group, index, total)` (ekran okuyucuların her hikâyede duyduğu;
  `index` 0'dan başlar).
- `class` — diyaloğa (`m-story-dlg`).

## Örnek

```tsx
import { StoryViewer, StoryRing, type StoryGroup } from "march/ui";

function Stories(props: { groups: StoryGroup[]; markSeen: (storyId: string) => void }) {
  let $open = false;
  let $start = "";
  return <div>
    {props.groups.map((g) => (
      <StoryRing name={g.name} src={g.avatar} state="new" on:click={() => { $start = g.id; $open = true; }} />
    ))}
    <StoryViewer
      open={$open}
      onClose={() => { $open = false; }}
      groups={props.groups}
      start={$start}
      duration={5000}
      onSeen={(_g, item) => props.markSeen(item.id)}
      onReply={(g, item, text) => sendReply(g.id, item.id, text)}
      onLike={(g, item, liked) => setLike(item.id, liked)}
    />
  </div>;
}
```

## Erişilebilirlik ve klavye

Diyalog "Stories" adlıdır (`labels.dialog`) ve odak içeride kalır. Kibar bir canlı bölge her değişimde "Ad: story 2 of
5" duyurur. Her denetim adlı bir düğmedir; ok, duraklat ve kapat düğmeleri kaydıramayan ya da basılı tutamayan kişiler
için hareketlerin yerini tutar. Sol / Sağ, Boşluk ve Esc odak yanıt alanında değilken çalışır. Görselin `alt`'ı öğenin
`alt`'ıdır; anlam taşıyan hikâyelere ver.

## Sık yapılan hatalar

- `onClose`'da kapatmamak: görüntüleyici senden kapatmanı ister, kendini gizlemez.
- Açıkken `start`'ı değiştirip atlamasını beklemek: görüntüleyici gösterilirken okunur.
- `items`'ı boş gruplar vermek: o kişi için gösterecek bir şey yoktur.
- `onSeen`'in hikâye başına bir kez çağrılacağına güvenmek: geri gidince de dahil, hikâye her gösterildiğinde çalışır.
