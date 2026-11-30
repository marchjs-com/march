`VerifiedMark`, bir adın hemen ardından gösterilen küçük "onaylı hesap" rozetidir: bir gönderinin yazarının yanında,
profil başlığında, arama sonucundaki kullanıcı satırında. İnsanlara hesabın söylediği kişi olduğunu anlatır. Metin
satırına oturacak boyda, tik işaretli mavi bir rozet çizer ve ona bir erişilebilir ad ("Onaylı hesap") verir; böylece
ekran okuyucu kullananlar da görenlerle aynı bilgiyi alır.

## Ne zaman kullanılır

- Bir kişiyi, kurumu ya da sayfayı adının yanında onaylı olarak işaretlemek: **VerifiedMark**.
- Metinli bir durum ya da kategori etiketi ("Yönetici", "Yeni"): **Badge**.
- Avatar üstünde varlık noktası (çevrimiçi, uzakta): **StatusDot**.
- Formda ya da listede genel bir başarı tiki: bir ikon (`check`) ya da **CheckMark**; onay rozetinin belirli bir anlamı
  vardır, "tamam" için kullanılmamalıdır.

## Nasıl çalışır

`VerifiedMark` bir kez çalışır ve ikonu tutan bir `<span class="m-verified-mark">` döndürür. Metnin ortasına hizalanan,
esnek bir satırda küçülmeyen ve bir metin satırı boyunu alan satır içi bir elementtir.

- İkon: varsayılan olarak hazır `badgeCheck` çizimi; `icon`, onu `march/icons`'tan başka bir ikonla, bir metinle ya da
  bir düğümle değiştirir (`m-verified-mark-own` içine sarılır).
- Boyut: `sm` 16 px (varsayılan, gövde metninin yanında), `md` 20 px (başlığın yanında), `lg` 24 px.
- Renk: marka mavisi (yoksa temanın bilgi rengi). Ortak prop `m:color` işaretin tamamına başka bir renk verir.
- Ad: `role="img"` ve `aria-label` = `label`; `label` verilmezse ya da boş metinse "Onaylı hesap". `label={false}` onu
  süs amaçlı yapar: rol yok, ad yok, `aria-hidden="true"`.
- Diğer öznitelikler (`title`, `id`, `data-*`) span'e geçer; `title`, fareyle gezen görenlere aynı sözcüğü ipucu olarak
  vermenin basit bir yoludur.

## Prop'lar

- `label` — erişilebilir ad. Varsayılan "Onaylı hesap". `false`: süs amaçlı, ekran okuyuculardan gizli. Erişimci
  alabilir.
- `icon` — rozet yerine kendi ikonun (`march/icons`'tan), metin ya da düğüm.
- `size` — `"sm"` (varsayılan), `"md"`, `"lg"`.
- `class` — işarete eklenen sınıflar.
- Diğer her öznitelik işarete geçer.

## Örnek

```tsx
import { VerifiedMark, Avatar } from "march/ui";
import { shieldCheck } from "march/icons";
import { If } from "march";

function AuthorLine(props: { user: { name: string; photo?: string; verified: boolean; official: boolean } }) {
  return <div class="author">
    <Avatar name={props.user.name} src={props.user.photo} size="sm" decorative />
    <b>{props.user.name}</b>
    <If when={props.user.verified}>
      <VerifiedMark title="Verified account" />
    </If>
    {/* an organisation: own icon, own colour, own name */}
    <If when={props.user.official}>
      <VerifiedMark icon={shieldCheck} m:color="brand-green" label="Official organisation" />
    </If>
  </div>;
}
```

## Erişilebilirlik ve klavye

Varsayılan adıyla ekran okuyucu satırı "Deniz Kaya, Onaylı hesap, resim" gibi okur (tam ifade okuyucuya göre değişir).
Kendi sözlerin daha açık değilse ("Onaylı organizatör") varsayılanı koru. `label={false}`'u yalnızca yanındaki metin
hesabın onaylı olduğunu zaten söylüyorsa kullan; yoksa bilgi ekran okuyucu kullananlar için kaybolur. İşaret odak almaz,
klavye davranışı yoktur; `title` ipucu yalnızca fare kullananlar içindir.

## Sık yapılan hatalar

- `color="brand-green"` yazmak: `color` bir prop değildir ve atılır. Ortak prop `m:color="brand-green"`'i kullan.
- "Nasılsa ikon" diye alışkanlıkla `label={false}` vermek: "onaylı" bilgisini veren tek yer rozettir, adına ihtiyacı
  vardır.
- Onu adın bağlantısının ya da düğmesinin içine koyup o denetime de ad vermek: işaretin adı, denetimin adının parçası
  ancak denetimin kendi `aria-label`'ı yoksa olur.
- Genel bir başarı ikonu olarak kullanmak: insanlar mavi tikin onaylı hesap anlamına geldiğini öğrenir.
