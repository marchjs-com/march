`initRepo`, bir `march/fs` dosya sisteminin bir klasöründe yeni, boş bir git deposu oluşturur ve onu `Repo` olarak
döndürür. `git init`'tir: git'in beklediği dosyalarla `.git` klasörünü kurar ve HEAD'i henüz commit'i olmayan bir dala
yöneltir. Düzen git'in kendisi olduğu için klasör masaüstü git ile de açılabilir.

## Ne zaman kullanılır

- Sürüm denetimi olmayan bir proje için başlamak: **initRepo**, ardından `repo.add(".")` ve `repo.commit(...)`.
- Var olan uzak bir deponun kopyasını almak: `clone`; `initRepo`'yu senin için çağırır.
- Zaten `.git` olan klasör: `openRepo` (orada `initRepo` çağırmak `"exists"` fırlatır).

## Nasıl çalışır

`<dir>/.git/HEAD`'e bakar; varsa çağrı `"exists"` kodlu `GitError` fırlatır. Yoksa `.git` altında `objects/info`,
`objects/pack`, `refs/heads`, `refs/tags` ve `info` klasörlerini oluşturur; `HEAD` (`ref: refs/heads/<branch>`), bir
`config` (`bare = false`, `filemode = false`, `logallrefupdates = true`), bir `description` ve `info/exclude` yazar.
Commit yapılmaz ve dal ref'i henüz yoktur; ilk commit'inle belirir. Dönen `Repo` canlı sinyallerini zaten tazelemiştir
(`repo.branch()` dal adını okur, `repo.changes()` her dosyayı izlenmeyen olarak listeler). Klasördeki mevcut dosyalara
hiçbir şey olmaz.

## Parametreler

`fs: FileSystem` ve `o`:

- `dir?: string`: çalışma klasörü, varsayılan `"/"` (`fs` içinde mutlak yol).
- `defaultBranch?: string`: ilk dal adı, varsayılan `"main"`.
- `author?: { name, email }`: commit'lerde kullanılır; yoksa yapılandırmada `user.name` ve `user.email` ayarla, yoksa ilk
  commit başarısız olur.
- `now?: () => number`: milisaniye cinsinden saat; çoğunlukla testler için.

## Dönüş değeri

`Promise<Repo>`.

## Örnek

```ts
import { initRepo } from "march/git";
import { memoryFs } from "march/fs";

const fs = memoryFs({ "/index.html": "<h1>Hello</h1>\n" });

const repo = await initRepo(fs, { author: { name: "Ada", email: "ada@example.com" } });
await repo.add(".");
await repo.commit({ message: "First commit" });

console.log(repo.branch(), repo.head());   // "main" and the new commit id
```

## Sık yapılan hatalar

- Var olan bir depoda çağırıp `"exists"`'i ele almamak; `openRepo` kullan ya da önce `findRepo` ile bak.
- Yazarı vermeyi unutmak: ilk `commit` `"invalid"` fırlatır.
- İlk commit ya da README beklemek; depo boş başlar.
