Import app icons from this folder:

```tsx
import { Plus, Search } from "../../assets/icons";
```

Add named exports to `index.ts` when introducing an icon. The SVG React
components come from Lucide; keep them in the dependency rather than copying
its files. Named exports let the build omit unused icons.

Icon types are exported from `src/types/assets/icons.ts`. Brand artwork lives
in `src/assets/taskline-logo.svg`.
