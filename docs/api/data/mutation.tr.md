`mutation(fn, options?)`, bir **yazma işlemini** (oluşturma, güncelleme, silme, form gönderme) çağırabileceğin bir fonksiyona
sarar; bu fonksiyon ayrıca arayüzüne işlemin sürüp sürmediğini, ne döndürdüğünü ve başarısız olup olmadığını söyler.
Başarılı olunca değişen veriyi gösteren sorguları tazeleyebilir. `query`'nin yazma karşılığıdır.

## Ne zaman kullanılır

- Sunucudaki veriyi değiştiren her şey: `save(user)`, `remove(id)`, `send(message)`.
- Veri okumak: `query`.
- Düğmenin kayıt sırasında döndürücü gösterip devre dışı kalması için: `save.pending()`.
- Liste sunucu yanıtlamadan önce güncellensin istiyorsan: `optimistic`.

## Nasıl çalışır

`mutation`, async bir `run(vars)` fonksiyonu döndürür ("vars" tek argümanındır) ve üç reaktif okuması vardır: `pending()`,
`error()` ve `result()` (son başarılı sonuç). Çağırınca sırasıyla şunlar olur:

1. Verildiyse önce `optimistic(vars)` çalışır. Durumunu hemen değiştirebilir ve bir **geri alma** fonksiyonu döndürebilir.
2. `pending` true olur, `error` temizlenir.
3. `fn(vars)` çalışır. Başarılıysa: sonuç saklanır (`result()`), `invalidates` içindeki her anahtar geçersiz kılınır
   (önbellek verisi atılır, aktif sorgular yeniden çekilir), `onSuccess(result, vars)` beklenir ve promise sonuçla çözülür.
4. Başarısızsa: `fn` başarısız olduysa geri alma fonksiyonu çalışır (sunucu yazmayı kabul ettikten sonra, `invalidates` ya da
   `onSuccess`'te çıkan bir hata iyimser değişikliği **geri almaz**), `error()` ayarlanır, `onError(e, vars)` (ya da `configure`'daki genel olan)
   çağrılır ve promise **reddedilir**; yani önemsediğin yerde `await save(u)` için `try/catch` gerekir.
5. Son olarak `pending` false olur.

Bir mutasyon kendiliğinden **yeniden denenmez** (yazma tekrarlanmak için güvenli olmayabilir). Hiçbir şeyi iptal etmez; iki kez
çağırırsan iki işlem çalışır ve `pending()` ikisi de bitene kadar true kalır.

## Parametreler

- `fn` — `(vars) => result | Promise<result>`: yazmayı yapar (genellikle `fetchJson`).
- `options.invalidates` — başarıdan sonra tazelenecek sorgu anahtarı önekleri (`["users"]`, bkz. `invalidate`).
- `options.optimistic` — `(vars) => void | (() => void)`; beklenen değişikliği şimdi uygula, nasıl geri alınacağını döndür.
- `options.onSuccess` — `(result, vars)`, çağrı çözülmeden önce beklenir. Hata fırlatırsa çağrı bütünüyle başarısız olur.
- `options.onError` — `(error, vars)`.

## Dönüş değeri

Bir `Mutation<V, R>`: `(vars) => Promise<R>` olarak çağrılabilir; ayrıca `pending()`, `error()`, `result()`.

## Örnek

```tsx
import { mutation, query, fetchJson } from "march/data";

type Todo = { id: number; title: string; done: boolean };

export function Todos() {
  const todos = query<Todo[]>("/api/todos");

  const toggle = mutation((t: Todo) =>
    fetchJson<Todo>(`/api/todos/${t.id}`, { method: "PATCH", body: { done: !t.done } }), {
    // show the change immediately; undo if the server refuses
    optimistic: (t) => {
      const before = todos();
      todos.mutate((list) => list?.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)));
      return () => todos.mutate(before);
    },
    invalidates: ["/api/todos"],
  });

  return (
    <ul>
      {() => (todos() ?? []).map((t) => (
        <li><label><input type="checkbox" checked={t.done} on:change={() => toggle(t)} disabled={toggle.pending()} /> {t.title}</label></li>
      ))}
    </ul>
  );
}
```

## Sık yapılan hatalar

- Kendi kodundan çağırırken reddi yakalamamak: hata `error()` içinde de olur, ama promise reddedilir.
- `invalidates` vermeyi unutmak: sorgular eski veriyi göstermeye devam eder.
- Sorgunun anahtarıyla eşleşmeyen bir `invalidates` öneki: `query("/api/todos")`'un anahtarı `"/api/todos"`'tur.
