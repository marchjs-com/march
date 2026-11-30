`StoryRing`, izlenecek hikâyesi olup olmadığını söyleyen renkli bir halkanın içindeki kişi avatarıdır: yeni hikâyeler
için marka renklerinden parlak bir geçiş, hepsi görülmüşse ince gri bir çizgi, yakın arkadaşlara özel hikâye için yeşil
bir halka ya da hiç halka yok. `onClick` ile o kişinin hikâyelerini açan düğme olur; hikâyeler yüklenirken halka döner.
Altında adlarıyla yan yana dizilmiş StoryRing'ler, bir akışın üstündeki tanıdık hikâye şerididir.

## Ne zaman kullanılır

- Bir kişinin (ya da sayfanın) hikâyelerine giriş noktası, tek başına ya da şeritte: **StoryRing**.
- Hikâye durumu olmayan bir avatar: **Avatar**.
- Halkaya basıldıktan sonra hikâyeleri izlemek: çubuklar için **StoryProgress** ile birlikte **StoryViewer**.
- Avatar üstünde durum noktası (çevrimiçi, meşgul): bir Avatar'ın yanında **StatusDot**; halka varlık durumunu değil,
  hikâyeleri anlatır.

## Nasıl çalışır

`StoryRing` bir kez çalışır. `onClick` yoksa `<span class="m-sring" role="img">`, varsa `<button class="m-sring">`
döndürür. İçinde: halkayı, avatarı ve isteğe bağlı + rozetini tutan bir çerçeve, altında da isteğe bağlı etiket.

- Halka bir banda kesilmiş CSS konik geçişidir: `state="new"` (varsayılan) turuncu, mavi, yeşil, mor ve pembe arasında
  döner; `"seen"` çerçeve renginde daha ince bir çizgidir; `"close"` yakın arkadaşların yeşilidir; `"none"` halkayı
  gizler ve avatarın çerçeveyi doldurmasını sağlar. `m:color` verilince `new` ve `close` halkaları o tek rengi kullanır.
- Avatar, `name` ve `src`'den yapılan bir **Avatar**'dır (resim yoksa baş harfler) ya da senin `avatar` düğümündür (bir
  logo, bir resim).
- `add`, alt-bitiş köşesinde küçük yuvarlak bir + rozeti gösterir (marka turuncusunda bir **CornerMark**): "hikâyene
  ekle".
- `loading`, `false` olana kadar halkayı hareket motorunda döndürür (tur başına 1,1 s); bileşen kaldırılınca dönme iptal
  edilir. Temel (essential) olarak işaretlidir; yüklemenin tek işareti olduğu için azaltılmış harekette de çalışır.
- Boyutlar: `sm` 40 px, `md` 58 px (varsayılan), `lg` 88 px; bant ve boşluk da onlarla büyür.
- Halkanın altındaki `label`, halka genişliğine (biraz fazlasına) üç noktayla kesilir; yeni hikâyelerde kalın, görülmüş
  olanlarda normal yazılır.

## Prop'lar

- `name` (zorunlu) — kişinin adı: avatar baş harfleri ve erişilebilir ad.
- `src` — avatar resminin adresi.
- `state` — `"new"` (varsayılan), `"seen"`, `"close"`, `"none"`.
- `size` — `"sm"`, `"md"` (varsayılan), `"lg"`.
- `label` — halkanın altındaki metin (şeritte genellikle kullanıcı adı).
- `add` — `true` + rozetini gösterir (kendi halkan). `addIcon` +'nın yerine kendi ikonunu ya da düğümünü koyar.
- `loading` — `true` halkayı döndürür ve düğmeye `aria-busy` yazar.
- `onClick` — `(event) => void`; halkayı düğme yapar.
- `ariaLabel` — kendi erişilebilir adın. Varsayılan: "Deniz, yeni hikâye" (`new` ve `close`), "Deniz, hikâye görüldü"
  (`seen`) ya da yalnızca ad (`none`).
- `avatar` — Avatar yerine kendi düğümün.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { StoryRing } from "march/ui";
import { For } from "march";

interface Person { id: string; name: string; handle: string; photo?: string; seen: boolean; closeFriend: boolean }

function StoryTray(props: { me: Person; people: Person[]; open: (id: string) => Promise<void>; add: () => void }) {
  let $loading = null as string | null;
  const open = async (id: string) => {
    $loading = id;                          // the ring turns while the stories load
    try { await props.open(id); } finally { $loading = null; }
  };
  return <nav class="story-tray" aria-label="Stories">
    <StoryRing name={props.me.name} src={props.me.photo} state="none" add label="Your story" onClick={props.add} />
    <For each={props.people} key="id">{(p) =>
      <StoryRing name={p().name} src={p().photo} label={p().handle}
        state={p().seen ? "seen" : p().closeFriend ? "close" : "new"}
        loading={$loading === p().id} onClick={() => open(p().id)} />}
    </For>
  </nav>;
}
```

## Erişilebilirlik ve klavye

`onClick` ile adı durumu da içeren ("Deniz, yeni hikâye") ve yüklenirken `aria-busy="true"` taşıyan yerel bir
düğmedir (Tab, Enter, Boşluk). `onClick` yoksa aynı adlı bir resimdir. Bu ad içeriğin yerine geçer: halka, içteki
avatar, + rozeti ve halkanın altındaki `label` metni ayrıca okunmaz. Bu yüzden etiket adın söylemediği bir şey
söylüyorsa (bir kullanıcı adı, "Hikâyen") onu `ariaLabel`'a koy (örneğin "Hikâyene ekle").

## Sık yapılan hatalar

- Bir `color` prop'u beklemek: yeni / yakın arkadaş halkasını yeniden renklendirmek için ortak prop
  `m:color="brand-purple"`'ı kullan.
- `state="close"` verip adın yakın arkadaşlardan söz etmesini beklemek: varsayılan ad `new` ile aynıdır; önemliyse
  `ariaLabel` ver.
- Hikâyeler açıldıktan (ya da açılamadıktan) sonra `loading`'i açık bırakmak: halka dönmeye devam eder. `finally`
  içinde temizle.
- + rozetini düğmenin içinde ayrı bir eylem yapmak: rozet süs amaçlıdır; halkanın tamamının tek bir eylemi vardır.
