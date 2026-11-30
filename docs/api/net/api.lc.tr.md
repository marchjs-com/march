`api(Cls, options?)`, uygulamanın kullanması gereken `Api` sınıfı örneğini döndürür. `api(UsersApi)`'yi iki kez çağırmak aynı
nesneyi verir; yani sınıfın uç noktaları, varsayılanları ve bağlı `Net`'i bir kez var olur. Bir `Api` elde etmenin
desteklenen tek yoludur ve sınıfın hangi `Net` ile konuşacağını seçtiğin yerdir.

## Ne zaman kullanılır

- Her `Api` sınıfı için modül düzeyinde bir kez: `export const users = api(UsersApi)`; bu sabiti her yerde içe aktar.
- Testlerde ya da ikinci bir arka uç için: `api(UsersApi, { net: testNet })` o `Net`'e bağlı ayrı bir örnek verir.
- Uygulama kodunda `new UsersApi()` kullanma.

## Parametreler ve dönüş değeri

- `Cls` — argümansız kurucusu olan, `Api`'yi genişleten bir sınıf.
- `options.net` — kullanılacak `Net`. Verilmezse örnek sınıf başına önbelleğe alınır (`WeakMap`) ve ortak `net` kullanılır.
  Verilirse her çağrıda yeni bir örnek oluşur, önbelleğe alınmaz; dönen değeri bir sabitte tut.
- Sınıf tipinde örneği döndürür; böylece `users.byId({ id })` tamamen tiplidir.

Arka planda ilk çağrı örneği oluşturur, ilk uç nokta çağrısı da `Net`'in `net:revalidate` olayına bağlanır; böylece
önbellek middleware'i arka planda yeniden doğruladığında uç noktalardan kurulan sorgular tazelenir.

## Örnek

```ts
import { Api, api, createNet } from "march/net";

class TodosApi extends Api {
  base = "/todos";
  list = this.get<{ id: number; title: string }[]>("/");
  add = this.post<{ id: number }, { title: string }>("/", { invalidates: ["todos"] });
}

// App code: the shared instance, bound to the global net
export const todos = api(TodosApi);

// Test code: the same class against a fake backend
const testNet = createNet({ baseUrl: "http://test" });
export const testTodos = api(TodosApi, { net: testNet });
```

## Sık yapılan hatalar

- `api(Cls, { net })`'i bir bileşen içinde çağırmak: her çizimde yeni örnek oluşur. Dışarıda bir kez oluştur.
- `api(A, { net: x })`'in `api(A)` ile aynı nesneyi döndürmesini beklemek: asla dönmez.
- Kurucusu argüman isteyen bir sınıf vermek: `api()` `new Cls()`'i argümansız çağırır.
