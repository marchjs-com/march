`Page`, bir uygulamanın tek bir ekranının çerçevesidir: başlık, altında isteğe bağlı bir satır, bir eylem düğmesi
sırası, ekmek kırıntısı yolu, Geri düğmesi ve sekmeler; içerik hemen altında. Başlığı tarayıcı sekmesinin başlığına da
yazar. Her rota için bir `Page` kullan; uygulamanın her ekranı aynı yapıya ve görünüme sahip olur.

## Ne zaman kullanılır

- Bir yönetim ya da uygulamanın her ekranı: "Users", "Invoice 1042", "Settings".
- Bir sayfanın **içinde** başlıklı blok: **Section** (açıklaması ve eylemleri olan bir `h2`).
- Çerçevesi aynı varsayılanlarla tekrarlanan sayfa (dar formlar, sekmeli ayarlar alanı): `Page.extend({ narrow: true })`
  ile bir tür yap.
- Sayfaların etrafındaki kabuk (gezinme, üst bilgi, alt bilgi): **Layout** / **AppShell**; `Page` onun içinde durur.
- Tanıtım ya da iniş sayfası: düz HTML; uygulama başlık çubuğuna ihtiyacın yok.

## Nasıl çalışır

`Page`, **Layout** üzerine kurulur. Birinin içindeyse kendi parçalarını ona ekler; tek başınaysa önce çevresine
varsayılan Layout'u çizer.

- Önce **ekmek kırıntılarıyla** bir üst bilgi (tembel yüklenir, yalnız yolu olan sayfalarda), sonra Geri düğmesi, `h1`
  başlık, alt başlık ve eylemlerden oluşan bir başlık çubuğu, ardından gövde çizer: çocukların ve `tabs` verdiysen
  altlarında **sekmeler**.
- `title`, Layout'un `titleTemplate`'i (örneğin `"%s · Acme"`) ile `document.title`'a da yazılır; sayfa gidince önceki
  başlık geri konur. Dokunmasın istiyorsan `documentTitle={false}` ver. Belgeye yalnızca metin başlık yazılır.
- `actions`, `ActionButton`'dan geçer: kullanıcının çalıştıramayacağı bir `action()` gizlenir.
- `back` bir yol (bağlantı), `true` (tarayıcı geçmişinde geri) ya da bir fonksiyondur.
- `corners`, `features` ve `layout`, bu sayfa gösterildiği sürece çevreleyen Layout'a içerik verir (`aside`'da bir
  süzgeç paneli, bir köşede yüzen düğme); sayfayla birlikte kaldırılır.
- Tüm değerler (`title`, `subtitle`, `breadcrumbs`, `tabs`) düz değer ya da erişimci olabilir ve canlı kalır.

## Prop'lar

- `title` — başlık (zorunlu): metin, bir düğüm ya da onu döndüren fonksiyon.
- `subtitle` — başlığın altında kısa bir satır.
- `actions` — başlık çubuğunun sağındaki düğmeler: `action()` nesneleri ya da öğeler dizisi.
- `breadcrumbs` — `[{ label, href? }]`; son öğe geçerli sayfadır ve `href`'i olmaz.
- `back` — bir yol metni, `true` ya da bir fonksiyon. Başlığın önüne yuvarlak bir Geri düğmesi koyar.
- `tabs` — içeriğin altındaki sekme tanımları (bkz. `Tabs`); `tabsQuery` etkin sekmeyi o URL sorgu parametresinde tutar;
  yenileme ya da paylaşılan bağlantı aynı sekmeyi açar.
- `narrow` — daha dar, ortalı sütun (formlar, ayarlar).
- `documentTitle` — belge başlığı değişmesin diye `false`. Varsayılan true.
- `layout` — çevreleyen Layout için `{ top, header, nav, aside, footer }` içeriği.
- `corners`, `features` — yalnız bu sayfaya özel yüzen denetimler ve Layout özellikleri. `features={{ name: false }}`,
  sayfa gösterildiği sürece düzenin o adlı özelliğini kapatır.
- `class` — köke ek sınıflar.
- diğer her öznitelik kök `<div>`'e aktarılır.

## Örnek

```tsx
import { Page, Section, action } from "march/ui";

const invite = action("Invite user", () => api.invite(), { can: "users.invite", key: "mod+i" });

function UsersPage() {
  return <Page
    title="Users"
    subtitle="People who can sign in to this workspace"
    breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Users" }]}
    actions={[invite]}
  >
    <Section title="Active" description="Signed in during the last 30 days">
      <p>…</p>
    </Section>
  </Page>;
}

// one kind of page for every settings screen
export const SettingsPage = Page.extend({ narrow: true, tabsQuery: "tab" });
```

## Erişilebilirlik ve klavye

Başlık ekranın tek `<h1>`'idir; rota başına benzersiz tut. Ekmek kırıntısı yolu etiketli bir gezintidir ("Breadcrumb");
son öğe geçerli sayfadır. Geri düğmesi "Back" etiketli gerçek bir düğme ya da bağlantıdır. Sekmeler standart sekme
desenindedir (ok tuşları aralarında gezer).

## Sık yapılan hatalar

- Düğüm döndüren bir fonksiyon başlık verip tarayıcı sekmesinde görmeyi beklemek: `document.title`'a yalnızca metinler
  yazılır.
- Bir rotada aynı anda iki Page kullanmak: ikisi de belge başlığını yazar, sonuncusu kazanır.
- Son ekmek kırıntısına `href` vermek: o geçerli sayfadır; `href`'siz bırak.
- Varsayılanları değiştirmek için Page'i saran kendi `MySettingsPage`'ini yazmak: canlı prop'ları canlı tutan
  `Page.extend`'i kullan.
