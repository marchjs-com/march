`shortcutsFeature`, `features={{ shortcuts: true }}`'nun arkasındaki hazır düzen özelliğidir. Uygulamanın klavye
kısayollarını keşfedilebilir yapar: `?` tuşu açıklaması olan her kısayolu gruplanmış olarak listeleyen bir pencere açar,
`Alt` basılı tutulunca da sayfada kısayolu olan her elementin yanında küçük bir tuş rozeti görünür. Varsayılan olarak
kapalıdır.

## Ne zaman kullanılır

- Kullanıcıların bulabilmesi gereken klavye kısayolları olan uygulamalar (editörler, yönetim araçları, e-posta benzeri
  listeler).
- Uygulamada kısayol yoksa gerekmez: pencere boş kalır.

## Nasıl çalışır

Özellik başlarken kısayol ipucu arayüzünü kendi parçasında yükler ve sayfanın sonuna bir kez bağlar. Bu arayüz,
kısayol ipucu yöneticisinin bildirdiğini çizer:

- Tutma tuşu (varsayılan `Alt`) 450 ms basılı tutulunca `aria-keyshortcuts` ya da `data-hotkey` taşıyan her elementin
  yanında bir rozet görünür (`command:` verilen düğmeler `aria-keyshortcuts`'u kendileri yazar). Onunla birlikte başka
  bir tuşa basmak (`Alt+S` gibi gerçek bir kombinasyon) rozetleri gizler; kullanıcı bakmıyor, kısayolu kullanıyordur.
- `?` tuşu "Keyboard shortcuts" penceresini açar: açıklaması olan her kısayol (kısayol yöneticisi bağları ve March'ın
  tuş yardımcılarıyla tanımlananlar) gruplanmış ve tuşlarıyla listelenir; geçerli ekranda kullanılamayanlar (başka
  bir kapsam, bir modalın altı) soluk gösterilir.

Tuşların kendisi (`Alt`, `?`) ve hangi elementlerin sayıldığı kısayol ipucu yöneticisinin ayarlarıdır, bu özelliğin
seçenekleri değil. Özellik durunca rozetler, pencere izleyicisi ve dinleyicileri kaldırılır. Özelliğin seçeneği yoktur.

## Örnek

```tsx
import { Layout, Button } from "march/ui";
import { Outlet } from "march/router";

// "?" lists the shortcuts; holding Alt shows the "N" badge on the button.
export const App = () =>
  <Layout features={{ shortcuts: true }}>
    <Button aria-keyshortcuts="N" on:click={() => newDraft()}>New draft</Button>
    <Outlet />
  </Layout>;

declare function newDraft(): void;
```

## Sık yapılan hatalar

- Tuşu bağlamadan bir elemente `aria-keyshortcuts` yazmak: rozet görünür ama tuş hiçbir şey yapmaz. Tuşu kısayol
  yöneticisiyle ya da bir `command:` ile bağla.
- Bu özelliği açarken bir de `ShortcutHints`'i kendin bağlamak: iki takım rozet çıkar. Birini kullan.
