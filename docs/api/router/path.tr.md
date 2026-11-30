`path()` geçerli rota yolunu reaktif bir metin olarak döndürür: `"/users/42"`. Uygulamanın taban yolu, `?query` ve
`#hash` çıkarılmıştır; bu yüzden her dağıtımda aynıdır ve rota desenlerinle doğrudan karşılaştırılır.

## Ne zaman kullanılır

- Geçerli bölümü vurgulamak, ekmek kırıntısı kurmak ya da adrese göre düzen seçmek: **path()**.
- Bir bağlantıyı "geçerli" işaretlemek: `<Link>` `aria-current` ve `active` sınıfını zaten kendisi verir.
- Yolun içindeki kimlik: `params()`. Sorgu metni: `query()`. `#` kısmı: `hash()`.

## Nasıl çalışır

Yönlendiricinin **gezinme başladığı anda** (tıklamada), yeni sayfa daha yüklenmeden güncellediği bir sinyali okur; etkin
bağlantıların ve ekmek kırıntılarının anında değişmesini bu sağlar. Sayfa yavaş yükleniyorsa eski sayfa hâlâ
gösterilirken `path()` yeni adrestir. Hash kipinde (ve bellek geçmişinde) `#/…` içindeki rotadır; history kipinde
taban çıkarılmış, sondaki eğik çizgisi ve `index.html`'i atılmış yol adıdır (kök için `"/"`). İlk gezinmeden önce
`"/"`'dir.

## Örnek

```tsx
import { path, Link } from "march/router";

function Crumbs() {
  // ["users", "42"] for "/users/42"; updates the moment a link is clicked
  const parts = () => path().split("/").filter(Boolean);
  return <nav aria-label="Breadcrumb">
    <Link href="/">Home</Link>
    <For each={parts}>{(p, i) => <span> / {p()}</span>}</For>
  </nav>;
}
```

## Sık yapılan hatalar

- İçinde sorgu aramak: `path()` `?`'ten önce biter; `query()` kullan.
- `"/users/:id"` gibi bir desenle karşılaştırmak: gerçek adresi tutar; desen için `route()?.route.pattern` kullan.
