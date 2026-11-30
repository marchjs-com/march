`ProfileHeader`, bir sosyal profil sayfasının üst bloğudur: bir kapak görseli (ya da markanın dört renginde yumuşak bir
degrade), kapağın üstüne taşan hikâye halkası içindeki avatar, isteğe bağlı onay işaretiyle ad, kullanıcı adı ve
biyografi, dönen sayılarla bir istatistik satırı (gönderi, takipçi, takip edilen) ve eylem düğmeleri: Follow, Message ve
bir ⋯ menüsü ya da kendi profilinde "Edit profile". `PostCard` gibi yalnızca çizer; veriyi sen tutarsın ve geri
çağrılara tepki verirsin.

## Ne zaman kullanılır

- Bir profil ya da kanal sayfasının üstü: **ProfileHeader**.
- Akıştaki tek gönderi: **PostCard**. Listedeki düz kişi satırı: **Avatar**'lı **ListRow**.
- Başka bir yerde (öneri listesi) yalnızca takip düğmesi: tek başına **FollowButton**.
- Hesap ayarları sayfası: bu değil, bir form.

## Nasıl çalışır

`user` tek bir nesne ya da erişimcidir: `{ name, handle?, avatar?, cover?, bio?, verified?, story?, posts?, followers?,
following?, private? }`. Her şey yalnızca değiştiği yerde yeniden çizilir.

- **Hangi düğmeleri kim görür.** `self` rolü baştan değiştirir. Başkasının profilinde (`self` false), `onFollow`
  verirsen Follow, `onMessage` verirsen Message düğmesi görünür; geri çağrı yoksa düğme hiç yoktur. `self` iken yalnızca,
  `onEdit` verilmişse, bir "Edit profile" düğmesi görünür. ⋯ menüsü (`menu`) öğesi varsa iki durumda da görünür.
- **Takip durumu.** `follow` `"follow"` (varsayılan), `"following"` ya da `"requested"`'dır (bir `FollowState`);
  `onFollow(next)` düğmenin geçmek istediği durumla çağrılır ve sinyalini sen ayarlarsın. Durum `"following"` iken başlık,
  `user.followers`'tan bir fazla takipçi gösterir; sayı düğmeyle birlikte döner. `user.private` bir hesapta düğme
  `"following"` yerine `"requested"`'a geçer.
- **İstatistikler.** `stats` `true` (üçü de), `false` ya da `["followers", "following"]` gibi sıralı bir listedir. Her
  istatistik, dönen sayılı bir karodur; `onStat(which)` verirsen ilgili listeyi açan düğmeler olurlar.
- **Avatar ve hikâye.** `user.story` halkayı belirler (varsayılan `"none"`, `"new"`, `"seen"` ya da `"close"`).
  `onAvatar` ile avatar bir düğme olur; bir StoryViewer açmak için kullan.
- **Kapak.** `cover` `"sm"` (120 px), `"md"` (varsayılan, 168), `"lg"` (216) ya da `"none"` (hiç kapak yok). `user.cover`
  yoksa kapakta marka renkli degrade görünür.

## Prop'lar

- `user` — profil. Zorunlu.
- `self`, `follow`, `onFollow`, `onMessage`, `onEdit`, `onStat`, `onAvatar` — rol, durum ve geri çağrılar; yukarıda.
- `menu` — ⋯ menüsü öğeleri; `menuIcon` — ikonu.
- `cover`, `stats` — kapak boyutu ve istatistik satırı.
- `labels` — kendi metinlerin: `profile(name)`, `edit`, `message`, `more`, `verified`, `posts`, `followers`, `following`.
- `verifiedIcon`, `messageIcon` — kendi ikonların; `false` onay işaretini ya da Message ikonunu gizler. `messageColor` —
  Message düğmesini o renkte dolu bir `primary` düğmeye çeviren renk jetonu (varsayılan: nötr).
- `class` — `<section>`'a.

## Örnek

```tsx
import { ProfileHeader, type ProfileUser } from "march/ui";
import type { FollowState } from "march/ui";

function ProfilePage(props: { user: ProfileUser; mine: boolean }) {
  let $follow: FollowState = "follow";
  return <ProfileHeader
    user={props.user}
    self={props.mine}
    follow={$follow}
    // set the state the button asks for; the follower count rolls up by itself
    onFollow={(next) => { $follow = next; void api.setFollow(props.user.handle, next); }}
    onMessage={() => openChat(props.user.handle)}
    onEdit={() => openEditor()}
    onStat={(which) => openList(which)}
    stats={["posts", "followers", "following"]}
    menu={[{ label: "Block", danger: true, onSelect: () => block(props.user.handle) }]}
  />;
}
```

## Erişilebilirlik ve klavye

Blok, "Profile of <ad>" adlı bir `<section>`'dır (`labels.profile`); ad 2. düzey bir başlıktır. Kapak süstür
(yardımcı teknolojilerden gizli). Follow, Message, Edit, menü düğmesi, istatistik karoları (`onStat` verilince) ve avatar
(`onAvatar` verilince) Tab ile ulaşılan, Enter ya da Boşluk ile etkinleştirilen gerçek düğmelerdir.

## Sık yapılan hatalar

- `onFollow` olmadan Follow düğmesi beklemek: geri çağrı yoksa düğme de yok. `onMessage` ve `onEdit` için de aynı.
- Durum `"following"` olunca `user.followers`'a kendin 1 eklemek: başlık bunu zaten yapar, sayı bir fazla çıkar.
- `labels`'ın Follow düğmesini yeniden adlandıracağını beklemek: metni `FollowButton`'dan gelir.
- `cover="none"` verip yine de `user.cover` geçmek: görsel çizilmez.
- Gizli hesapta takip durumunu kendin ilerletmek: `user.private` ver ve düğmenin `"requested"` istemesine izin ver.
