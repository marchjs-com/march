`net`, uygulamanın ortak `Net` örneğidir: bir March uygulamasının her parçasının kullandığı tek istek istemcisi.
`march/net`'i içe aktardığında bir kez oluşturulur ve `http`, `ws`, `sse` taşıyıcıları hazırdır; yani
`net.get("/api/users")` hiçbir kurulum olmadan çalışır. Her şey bu tek nesneden geçtiği için tek bir `fetch()` çağrısının
yanıtlayamayacağı soruları yanıtlayabilir: kaç istek çalışıyor, en yeni arama hangisi, uygulama çevrimdışı mı.

`march/net`'i içe aktarmak ayrıca yönlendiricinin sayfa yüklemelerini ve `lazy()` parça yüklemelerini `net` üzerinden
geçirir; yavaş bir rota parçası da herhangi bir API çağrısı gibi öncelik, yeniden deneme ve olay alır.

## Ne zaman kullanılır

- Uygulama kodundaki her HTTP çağrısı: `net.get`, `net.post`, `net.put`, `net.patch`, `net.delete`.
- Başlangıçta bir kez yapılan genel kurulum: `net.configure({ baseUrl })` ve `net.use(auth(...), cache(), ...)`.
- Genel yükleniyor çubuğu ya da "çevrimdışısın" bandı: `net.pending()`, `net.online()` ve `net.offlineQueue()` oku.
- İkinci bir arka uç ya da yalıtılmış test: bunu değiştirmek yerine kendi `Net`'ini (ya da `createNet()`) oluştur.

## Nasıl çalışır

`net` düz bir `Net` örneğidir (tüm metotlar için **Net**'e bak). Ortak örneğe özgü iki şey var:

- `Api` sınıflarının varsayılanıdır: `{ net: başka }` vermedikçe `api(UsersApi)` `net` üzerinden konuşur.
- İçe aktarılırken onun için `routeLoads()` çağrılır; böylece rota ve parça yüklemeleri `"route"` ve `"part"`
  kategorilerinde, `route` / `data` öncelikli ve `retry: 2` ile birer istek sayılır.

Başlangıç ayarları: `baseUrl: ""`, `timeout: 30000`, 300 ms beklemeli iki yeniden deneme, `maxConcurrent: 6`, varsayılan
başlık yok. İlk istekten önce yapılandır; sonradan eklenen middleware yalnız sonraki istekleri etkiler.

## Örnek

```tsx
import { net, auth, cache, acceptLanguage } from "march/net";

// app start: one-time setup
net.configure({ baseUrl: "https://api.example.com", timeout: 15_000 });
net.use(auth({ token: () => session.token, refresh: renewSession }), acceptLanguage(), cache());

// a top bar that reacts to the whole app's traffic
export function TopBar() {
  return (
    <header>
      <If when={net.pending() > 0}><progress /></If>
      <If when={!net.online()}>You are offline. {net.offlineQueue()} change(s) waiting.</If>
    </header>
  );
}

// a component loading data
export async function loadUser(id: string) {
  return net.get<User>("/users/:id", { params: { id }, category: "users", cache: "5m" });
}
```

## Sık yapılan hatalar

- Doğrudan `fetch()` çağırmak: bekleyen sayacını, yeniden denemeyi, çevrimdışı kuyruğu ve hata raporlarını atlar.
- Bir bileşen içinde `net.use(...)` çağırmak: her çizimde middleware yeniden eklenir. Middleware'i başlangıçta bir kez kur.
- `net.config.baseUrl`'in tam URL'lere de uygulanmasını beklemek: yalnız göreli yollara eklenir (`https://…`, `//…`,
  `ws:` ya da `sse:` adreslerine eklenmez).
- Örnekleri karıştırmak: kendi `Net`'inden giden istek `net.pending()` içinde görünmez.
