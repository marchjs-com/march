`toastsFeature`, `features={{ toasts: true }}`'nun arkasındaki hazır düzen özelliğidir: düzene kendi bildirim
taşıyıcısını (toast host) verir; `toast("Kaydedildi")` mesajları orada görünür. Bildirimler onsuz da çalışır, çünkü
ilk `toast()` çağrısı kendine bir taşıyıcı oluşturur; özellik, taşıyıcının düzenin bir parçası olması, onunla başlaması
ve onunla kaldırılması için vardır. Varsayılan olarak kapalıdır ve seçeneği yoktur.

## Ne zaman kullanılır

- Taşıyıcının baştan var olmasını (ilk bildirim taşıyıcının oluşturulmasını beklemesin) ve düzenle birlikte
  temizlenmesini istiyorsan; örneğin bağlanıp kaldırılan bir düzende (gömülü bir uygulama, testler).
- Aksi hâlde gerekmez: `toast()` çağırman yeter.

## Nasıl çalışır

Özellik başlarken `<body>`'nin sonuna bir taşıyıcı ekler; ilk boyamadan sonra bildirim modülünü ve portalı kendi
parçalarında yükler. `toast` katmanında (pencerelerin ve açılır panellerin üstündeki katman) bir `Portal` içine bir
`ToastHost` çizer; böylece mesajlar her şeyin üstünde görünür kalır. Uygulamanın herhangi bir yerinden yapılan her
`toast()` çağrısı mesajını bu taşıyıcıda gösterir. Düzen gidince taşıyıcı, ekranda kalan bildirimlerle birlikte
kaldırılır.

## Örnek

```tsx
import { Layout, Button, toast } from "march/ui";
import { Outlet } from "march/router";

export const App = () =>
  <Layout features={{ toasts: true }}>
    <Outlet />
  </Layout>;

// Anywhere below: the message shows in the layout's host.
export const SaveButton = (props: { save: () => Promise<void> }) =>
  <Button variant="primary" on:click={async () => {
    await props.save();
    toast("Changes saved", { kind: "success" });
  }}>Save</Button>;
```

## Sık yapılan hatalar

- `<ToastHost />`'u kendin çizip bir de özelliği açmak: iki taşıyıcı olur, mesajlar iki kez görünebilir. Birini seç.
- Özellik kapalıyken bildirimlerin çalışmayacağını sanmak: ilk `toast()`'un oluşturduğu taşıyıcıyla yine çalışırlar.
