`onRouteChange(fn)` geçerli rota her değiştiğinde fonksiyonunu yeni eşleşmeyle çalıştırır (hiçbir rota eşleşmezse
`null`). Gezinmenin kendisine ait yan etkiler içindir: analitiğe sayfa görüntülemesi göndermek, odağı yeni sayfanın
başlığına taşımak, menüyü kapatmak.

## Ne zaman kullanılır

- Gezinme başına bir kez olması gereken yan etki: **onRouteChange**.
- Geçerli rotaya bağlı bir şeyi göstermek (etkin sekme, başlık): JSX'te `path()`, `params()` ya da `route()` oku;
  kendiliğinden güncellenirler.
- Gezinmeyi durdurmak: `beforeLeave()` ya da `guard`.

## Nasıl çalışır

Yönlendiricinin geçerli eşleşmesi üzerinde bir etki (effect) oluşturur. İlk çalışma (çağırdığında zaten geçerli olan
rota) atlanır; `fn` yalnızca değişiklikleri görür. `fn` izlenmeden çalışır: içinde okuduğun sinyaller onu yeniden
tetiklemez. Etki geçerli sahibe bağlıdır; bir bileşenin ya da başka bir etkinin içinde, sahip yok edilince kendiliğinden
durur. Eşleşme `{ route, params, path, meta }` biçimindedir; aynı sayfanın yalnızca sorgusunu ya da `#hash`'ini
değiştiren değişiklikler rota değişikliği sayılmaz.

## Örnek

```tsx
import { onRouteChange } from "march/router";

function Shell() {
  // runs after each navigation, not for the page that is already shown
  onRouteChange((m) => {
    analytics.pageview(m?.path ?? "(not found)");
    document.querySelector<HTMLElement>("main h1")?.focus();
  });
  return <main>{/* <Router /> … */}</main>;
}
```

## Sık yapılan hatalar

- İlk sayfa için çağrı beklemek: atlanır; gerekiyorsa kodunu bir kez kendin çağır.
- Gösterim için bir şey hesaplamak: hiçbir şey döndürmez ve reaktif değildir. `route()` ya da `params()` kullan.
- Sahibin olmadığı yerde (modül düzeyi) çağırmak: bir daha durdurulamaz.
