`LinkCard`, tüm yüzeyi tek bir bağlantı olan karttır: bir panelin ana sayfasında ya da ayarlar dizininde her biri bir
bölüme götüren kutular ("Üyeler — ara ve yönet", "Faturalama — faturalar ve planlar"). Renkli bir kutu içinde ikon
(ya da avatar gibi kendi baş öğen), tek satırlık bir başlık, bir açıklama, sonda küçük bir metin (sayı, durum) ve
üzerine gelince ya da klavyeyle odaklanınca kayarak beliren bir ok dizer. Tek bir `<a>` olduğu için kartın her yeri
tıklanır, orta tık yeni sekmede açar ve ekran okuyucu onu tek bir bağlantı olarak okur.

## Ne zaman kullanılır

- Izgarada kart olarak gösterilen, başka bir sayfaya giriş noktası: **LinkCard**.
- İçinde birkaç eylem ya da bağlantı (düğmeler, menüler) olan kart: kendi düğmeleriyle bir **Card**; bir bağlantı
  başka etkileşimli öğe taşıyamaz.
- Listede gezinen bir satır: `href`'li **ListRow**.
- Cümle içinde düz metin bağlantısı: yönlendiricinin **Link**'i.

## Nasıl çalışır

LinkCard bir kez çalışır ve `m-link-card` sınıflı, yönlendiricinin `Link`'ini döndürür. Bu ona uygulama içinde sayfa
yenilenmeden geçiş, üzerine gelince ya da odakta hedef sayfanın önceden yüklenmesi ve geçerli rota kartın `href`'i ya
da onun altıysa `aria-current="page"` ile `active` sınıfını verir. Şemalı bir adresi (`https://…`, `mailto:…`)
tarayıcı her zamanki gibi açar.

- Baş kısım: `lead` (herhangi bir düğüm) önceliklidir; yoksa `icon`, `tone` tonlu (varsayılan `"primary"`) bir
  `IconTile` içinde çizilir. `color` o kutuya bir tema renk belirteci koyar ve `tone`'a baskın gelir. İkisi de yoksa
  baş kısım olmaz.
- Başlık `OverflowText`'ten geçer: tek satırda kalır, kesilirse üzerine gelince kayar.
- `title`, `description` ve `meta` metin, düğüm ya da erişimci alır; erişimciler yerinde güncellenir.
- LinkCard'ın tanımadığı her prop bağlantıya geçer: `target`, `rel`, `prefetch`, `exact`, `replace`, `data-*`,
  `aria-*`. Tıklamada bir yan etki (analitik) için `on:click` kullan: bağlantı gezinme için kendi `onClick`'ini
  koyar ve senin verdiğin düz `onClick`'in yerini alır.

## Prop'lar

- `href` — hedef: bir uygulama yolu (`"/members"`) ya da tam bir URL. Zorunlu.
- `title` — ana metin, tek satır. Zorunlu.
- `description` — başlığın altında bir satır ya da paragraf; normal kaydırılır.
- `icon` — kutuda çizilen, `march/icons`'tan bir ikon (ya da ikon adı).
- `tone` — kutunun tonu: `"primary"` (varsayılan), `"neutral"`, `"success"`, `"warn"`, `"danger"`, `"info"`,
  `"violet"`, `"pink"`, `"teal"`. Sinyal alabilir.
- `color` — kutu için tema renk belirteci (örneğin `"brand-orange"`); `tone`'a baskın gelir.
- `lead` — kutu yerine baştaki kendi içeriğin (bir `Avatar`, bir resim).
- `meta` — sonda, eşit genişlikli rakamlarla küçük sönük metin (bir sayı, "Beta").
- `arrow` — `true` (varsayılan): üzerine gelince ve odakta görünen sağ üst ok; `false`: yok; ya da kendi düğümün.
- `class` — bağlantıya eklenen sınıflar.

## Örnek

```tsx
import { LinkCard, Avatar } from "march/ui";
import { users, wallet, settings } from "march/icons";

function AdminHome(props: { members: () => number; team: { name: string; href: string } }) {
  return <div sx={{ cols: 3, gap: 3 }}>
    {/* meta is an accessor: the count stays live */}
    <LinkCard href="/members" icon={users} title="Members" description="Search, invite and manage roles"
      meta={() => props.members()} />
    <LinkCard href="/billing" icon={wallet} tone="success" title="Billing" description="Invoices and plans" />
    {/* own lead instead of the icon tile, no arrow */}
    <LinkCard href={props.team.href} lead={<Avatar name={props.team.name} />} title={props.team.name} arrow={false} />
    {/* extra props go to the link: open the docs in a new tab */}
    <LinkCard href="https://marchjs.com/docs" target="_blank" rel="noopener" icon={settings} title="Docs" />
  </div>;
}
```

## Erişilebilirlik ve klavye

Tek bir `<a>`'dır: Tab sırasında tek duraktır, Enter ile açılır. Erişilebilir adı metnidir: başlık, açıklama ve meta
birlikte; kutu ve ok süs öğesidir (`aria-hidden`). Açıklamayı kısa tut, çünkü her seferinde okunur. Odak halkası
bağlantının kendisinindir; ok, üzerine gelindiği gibi klavye odağında da görünür ve sağdan sola yazıda yansır. Hareket
azaltılmışsa kart yükselmez, ok kaymaz.

## Sık yapılan hatalar

- `description` ya da `meta` içine `Button` veya başka bir bağlantı koymak: bağlantı içinde etkileşimli öğe geçersizdir
  ve ekran okuyucuyu şaşırtır. Ayrı düğmeleri olan bir Card kullan.
- `href`'in yanında bir tıklama işleyicisinde kendin gezinmek: bağlantı zaten gezinir. `on:click`'i yalnız yan etkiler
  için kullan; yeni sekme için `target="_blank"` (ya da orta tık).
- Başlığın alt satıra geçmesini beklemek: tasarım gereği tek satırdır. Uzun metni `description`'a koy.
- Hem `icon` hem `lead` vermek: `lead` kazanır, ikon çizilmez.
