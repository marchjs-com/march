`openRepo`, bir klasörde zaten bulunan git deposunu açar ve `Repo` olarak döndürür. `initRepo` ya da `clone` ile
oluşturulmuş depoda olduğu gibi, bir dosya sistemini (örneğin kullanıcının diskinden seçtiği klasörü) masaüstü git'in
oluşturduğu bir depoya yönelttiğinde de aynı şekilde çalışır.

## Ne zaman kullanılır

- Kullanıcının daha önce çalıştığı bir projeyi yeniden açmak (IndexedDB / OPFS'teki ya da diskten seçilen klasör):
  **openRepo**.
- Klasör bir deponun alt klasörü olabilir: kökü `findRepo(fs, path)` ile bul, sonra `openRepo(fs, { dir })`.
- Henüz depo yok: `initRepo`. Uzaktan kopya: `clone`.

## Nasıl çalışır

`<dir>/.git/HEAD`'in var olduğunu denetler; yoksa `"notfound"` kodlu `GitError` fırlatır ("No git repository in ...").
Sonra `Repo`'yu kurar ve `refresh()` çalıştırır; bu HEAD'i, index'i, `.gitignore` kurallarını ve çalışma klasörünü okur;
böylece söz çözüldüğünde `repo.branch()`, `repo.head()`, `repo.status()` ve `repo.changes()` gerçek değerleri taşır.
Yalnızca `dir`'in kendisindeki `.git` klasörü dikkate alınır: yukarı doğru aramaz (o `findRepo`'dur) ve worktree ya da
alt modüllerde kullanılan `.git` *dosyalarını* yok sayar. Çok kez açmak ucuzdur ve hiçbir şeyi kilitlemez; aynı klasördeki
iki `Repo` nesnesi, diğerinde `refresh()` çağırana kadar birbirinin değişikliklerini bilmez.

## Parametreler

`fs: FileSystem` ve `o`:

- `dir?: string`: depo klasörü (`.git`'in bulunduğu yer), varsayılan `"/"`.
- `author?: { name, email }`: commit'ler için; yoksa `.git/config` içindeki `user.name` / `user.email` kullanılır.
- `now?: () => number`: testler için milisaniye saati.

## Dönüş değeri

`Promise<Repo>`.

## Örnek

```ts
import { openRepo, findRepo, GitError } from "march/git";

// The user picked /projects/site/src: where does its repository start?
const root = await findRepo(fs, "/projects/site/src");   // "/projects/site" or undefined

try {
  const repo = await openRepo(fs, { dir: root ?? "/" });
  console.log(repo.branch(), repo.changes().length, "changed files");
} catch (e) {
  if (e instanceof GitError && e.code === "notfound") offerToInit();
  else throw e;
}
```

## Sık yapılan hatalar

- `dir` olarak alt klasör vermek: `.git`'i içeren klasör olmalı.
- Başka bir araç klasörü değiştirdikten sonra eski `Repo`'yu tutmak: `await repo.refresh()` çağır.
- Bozuk depo için `"notfound"` beklemek: yalnızca eksik `.git/HEAD` denetlenir.
