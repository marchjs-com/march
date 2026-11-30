`UserMenu`, bir uygulamanın "ben kimim" denetimidir: oturum açmış kişinin avatarını, adını ve ikinci bir satırı (genelde
e-posta) gösteren, yapabileceği şeylerle (profil, ayarlar, hesap değiştir, çıkış yap) bir menü açan düğme. Genellikle yan
çubuğun altında ya da üst çubuğun sağ ucunda durur.

## Ne zaman kullanılır

- Uygulama kabuğunun hesap düğmesi ve hesap eylemleri menüsü: **UserMenu**.
- Oturum açmış kullanıcıyla ilgili olmayan menü (satır eylemleri, "daha fazla" menüleri): `Menu`.
- Yalnızca bir kişinin resmi: `Avatar`.
- Giriş ya da kayıt ekranı: `AuthLayout`.

## Nasıl çalışır

`UserMenu` bir kez çalışır ve tetikleyicisi üç parça içeren bir ghost düğme olan bir `Menu` kurar: küçük bir `Avatar`, ad ve
`detail` verilmişse daha sönük ikinci satır içeren bir metin bloğu ve küçük bir yukarı/aşağı chevron. Ad metni bir
`OverflowText`'tir; uzun ad ya da e-posta yerleşimi bozmak yerine kırpılır ve üzerine gelince ya da odaklanınca kayar.

Değişebilen her şey canlıdır: `name`, `detail`, `avatar`, `items` ve `class` düz değer ya da sinyal / fonksiyon alır; yalnız o
metin, görsel ya da liste güncellenir. Avatar `src`'si yoksa avatar `name`'in baş harflerini (ve ondan türetilen bir rengi)
gösterir. `name` yoksa düğme etiketi "Account"a düşer.

Menü sıradan bir `Menu`'dür: `items` `{ label, onSelect, icon, href, danger, disabled, hidden, can, shortcut }` nesneleri,
`action()` nesneleri (izin denetimi, onay ve toast'larıyla), `href` ile bağlantılar ve ayraç için `"-"`'dir. Gizli ya da izin
verilmeyen öğeler çıkarılır. Varsayılan olarak düğmenin üstünde açılır (`top-start`); bu yan çubuk altına uyar, üst çubuk için
`bottom-end` kullanın.

`compact` yalnızca avatarı gösterir. Metin ve chevron `m-rail-hide` sınıfını taşır; yan çubuğu daraltan bir simge rayı onları
da gizler.

## Prop'lar

- `name` — kişinin adı: düğme metni, avatarın baş harfleri ve menünün etiketi (varsayılan "Account"). Zorunlu.
- `detail` — adın altındaki ikinci satır, örneğin e-posta.
- `avatar` — avatar görselinin URL'si; verilmezse baş harfler çizilir.
- `items` — menü girdileri (yukarıya bakın); `"-"` ayraçtır. Zorunlu.
- `compact` — `true` yalnızca avatarı gösterir (dar ray ya da üst çubuk).
- `placement` — menünün açıldığı yön: `"top-start"` (varsayılan), `"top-end"`, `"bottom-start"` ya da `"bottom-end"`.
- `class` — düğmeye eklenen sınıflar (her zaman `m-user-btn` vardır).

## Örnek

```tsx
import { UserMenu, action } from "march/ui";
import { user as session } from "./session";   // your own signed-in user store

const signOut = action("Sign out", async () => { await fetch("/api/logout", { method: "POST" }); location.assign("/login"); },
  { confirm: "Sign out of this device?" });

export function SidebarFooter() {
  return <UserMenu
    name={session().name}
    detail={session().email}
    avatar={session().photoUrl}
    placement="top-start"
    items={[
      { label: "Profile", href: "/account" },
      { label: "Switch account", onSelect: () => location.assign("/accounts") },
      "-",
      signOut,
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

Tetikleyici bir menü duyuran düğmedir (`aria-haspopup="menu"`, `aria-expanded`). Enter, Space ya da Aşağı ok menüyü açar; ok
tuşları öğeler arasında gezdirir, Enter seçer, Escape kapatır ve odağı düğmeye geri verir. Avatar süslemedir; erişilebilir adı
ad metni verir; `compact` kipinde de düğmenin etiketi addır.

## Sık yapılan hatalar

- `name`'i vermemek: düğme "Account" der ve avatarda baş harf olmaz.
- Menünün ekran dışına açıldığı yere koymak: altbilgi `top-*`, üst çubuk `bottom-*` ister.
- Yıkıcı eylemleri `action()`'da `confirm` olmadan listelemek: çıkış ve silme onayı hak eder.
- Oturum açmış kullanıcı dışında bir şey için kullanmak: sıradan bir `Menu` kullanın.
