`extname`, dosyanın uzantısını noktasıyla verir (`"a.ts"` için `".ts"`); uzantı yoksa boş metin döner. Dosyaya nasıl
davranacağınıza karar vermek için kullanılır: hangi simge, hangi editör dili, görsel mi değil mi.

## Ne zaman kullanılır

- Dosyayı uzantıya göre bir dile, simgeye ya da MIME türüne eşlemek için.
- Bir listeyi süzerken (`extname(e.name) === ".md"`).
- Dosyanın tam adı için `basename` kullanın.

## Nasıl çalışır

`basename` alınır, içindeki son `.` bulunur ve oradan sona kadar olan kısım döner. Yalnızca son nokta sayılır:
`"a.test.ts"` için `".ts"`, `"archive.tar.gz"` için `".gz"` çıkar. Adın en başındaki nokta uzantı başlatmaz; yani
`".gitignore"` gibi nokta dosyaları ve `"Makefile"` gibi noktasız adlar `""` verir. Sondaki nokta (`"a."`) `"."`
döndürür. Yalnızca yolun son parçasına bakılır; klasör adındaki nokta (`"/v1.2/readme"`) yok sayılır. Büyük/küçük harf
korunur (`".TS"` olduğu gibi kalır).

## Parametreler

- `path` — bir yol ya da yalnızca dosya adı. `string` döner.

## Örnek

```ts
import { extname } from "march/fs";

const language: Record<string, string> = { ".ts": "typescript", ".tsx": "typescript", ".css": "css", ".md": "markdown" };
const langOf = (path: string): string => language[extname(path).toLowerCase()] ?? "plaintext";

extname("/src/app.test.ts"); // ".ts"
extname("/.gitignore");      // ""
extname("/v1.2/readme");     // ""
langOf("/src/App.TSX");      // "typescript"
```

## Sık yapılan hatalar

- `".ts"` yerine `"ts"` ile karşılaştırmak: nokta sonucun parçasıdır.
- Harf boyutunu unutmak: tabloda aramadan önce küçük harfe çevirin.
- `".tar.gz"` gibi çift uzantı beklemek; yalnızca son parça döner.
