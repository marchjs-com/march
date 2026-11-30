`FollowButton`, bir profilin, kanalın ya da sayfanın "Takip et" düğmesidir. Takibin üç durumunu bilir: henüz takip
edilmiyor ("Takip et", + işaretli dolgulu hap), takip ediliyor ("Takip ediliyor", tik işaretli çerçeveli hap) ve gizli
bir hesap için onay bekleyen istek ("İstek gönderildi", saat işaretiyle). Ona basmak sana sonraki durumu söyler; sen
onu saklarsın (ve sunucunu çağırırsın), düğme de iki görünüm arasında canlandırılır: hapın genişliği bir etiketten
diğerine yaylanır, ikon dönerek gelir, yeni bir takibi renkli noktalardan küçük bir patlama kutlar. "Takip ediliyor"un
üzerine gelinince düğme kırmızıya döner; bu, basınca takibin bırakılacağı uyarısıdır.

## Ne zaman kullanılır

- Bir kişiyi, ekibi, kanalı, etiketi takip etmek / bırakmak: **FollowButton**.
- Basılı görünümlü başka bir aç/kapa işi (bir konuya abone ol, sessize al): `pressed` ile bir **Button**.
- Bir gönderiyi beğenmek: **LikeButton**.
- Katılmanın kendi formu ya da kuralları olan bir gruba katılmak: bir `action()` ile **ActionButton** (onay, yetki
  kontrolü); takibin onay adımı yoktur.

## Nasıl çalışır

`FollowButton` bir kez çalışır ve hap biçimli bir **Button** (`class="m-follow"`) döndürür. Denetimlidir: düğme
`state` ne diyorsa onu gösterir, basmak yalnızca `onChange(next)`'i çağırır.

- Sonraki durum: `"follow"`'dan `"following"`'e, `private` doğruysa `"requested"`'e; `"following"` ya da
  `"requested"`'ten `"follow"`'a (takibi bırak ya da isteği geri al).
- Görünüm: `"follow"` dolgulu primary türüdür (marka mavisi ya da `m:color` rengi); `"following"` ve `"requested"`
  `aria-pressed="true"` taşıyan çerçeveli secondary türüdür.
- Hareket, `onChange` döndükten hemen sonra (bir mikro görev sonra): genişlik değiştiyse eski genişlikten yenisine 380
  ms'de yaylanır (`block` ile değil); ikon dönerek gelir. Yeni durum `"following"` ise düğmeden sekiz nokta saçılır
  (istekte saçılmaz). Hepsi hareket motorunda çalışır ve azaltılmış harekette atlanır; yalnızca durum değişikliği kalır.
- Boyutlar: `md` 42 px, `sm` 32 px yüksekliğindedir.

## Prop'lar

- `state` (zorunlu) — `"follow"` (`undefined` da böyle sayılır), `"following"` ya da `"requested"`. Düz değer ya da
  erişimci / sinyal; düğmenin değişmesi için bunun değişmesi gerekir.
- `onChange` (zorunlu) — `(next) => void`; basınca sonraki durumla çağrılır. `state`'i burada güncelle.
- `private` — `true`: takip hemen olmaz, istek gönderilir (`"requested"`).
- `name` — kimin takip edildiği; erişilebilir adda kullanılır ("Deniz takip et").
- `size` — `"sm"` ya da `"md"` (varsayılan).
- `block` — `true` kapsayıcı genişliğine yayar (o zaman genişlik yayı olmaz).
- `labels` — kendi düğme metinlerin; `{ follow, following, requested }` içinden istediklerin ("Katıl" / "Üye" /
  "Bekliyor").
- `ariaLabel` — `(state, name) => string`, kendi erişilebilir adın.
- `icon` — `true` (varsayılan: +, tik, saat), hiç olmaması için `false` ya da kendi ikonun için `(state) => node`.
- `burst` — `false` yeni takipteki noktaları kapatır.
- `morph` — `false` genişlik yayını ve ikon dönüşünü kapatır.
- `class` — düğmeye eklenen sınıflar.

## Örnek

```tsx
import { FollowButton } from "march/ui";
import type { FollowState } from "march/ui";

function ProfileActions(props: { user: { id: string; name: string; private: boolean; follow: FollowState };
  save: (id: string, s: FollowState) => Promise<void> }) {
  let $state = props.user.follow;
  const change = async (next: FollowState) => {
    const before = $state;
    $state = next;                       // update at once: the morph measures the new label right away
    try { await props.save(props.user.id, next); }
    catch { $state = before; }           // the server said no: go back
  };
  return <FollowButton state={$state} onChange={change} name={props.user.name} private={props.user.private} />;
}
```

## Erişilebilirlik ve klavye

`aria-pressed` taşıyan (takip edilirken ya da istek bekliyorken basılı) yerel bir düğmedir; Tab ile ulaşılır, Enter /
Boşluk ile basılır. `name` verilince erişilebilir adı basmanın ne yapacağını söyler: "Deniz takip et", "Deniz takip
ediliyor, takibi bırakmak için basın", "Deniz için takip isteği gönderildi, geri almak için basın" (Türkçe
çeviride ek yoktur; daha doğal bir cümle için `ariaLabel` ver). `name` yoksa ad, görünen
etikettir. İkon ve patlama süs amaçlıdır (`aria-hidden`).

## Sık yapılan hatalar

- Düz bir `state="follow"` verip `onChange`'te hiçbir şey güncellememek: düğme hiç değişmez. Durumu bir sinyalde tut ve
  `onChange` içinde ata.
- Durumu ancak sunucu yanıt verince atamak (`await save(); $state = next`): düğme tepkisiz görünür ve genişlik yayı
  atlanır, çünkü ölçüm anında etiket henüz değişmemiştir. Önce güncelle, hata olursa geri al.
- Takibi bırakmadan önce bir onay beklemek: yoktur; tek uyarı kırmızı üzerine gelme görünümüdür. Uygulaman gerektiriyorsa
  `onChange` içinde `confirm()` ile sor.
- `labels` verip `name` vermemek: ekran okuyucu kimin olduğunu söylemeden yalnızca "Takip ediliyor" der.
