# Styling

Tailwind CSS and styling patterns.

## Tailwind CSS

Primary styling with utility classes:

```tsx
<div className="min-h-screen bg-[var(--light-grey)] p-4 md:p-8">
  <h1 className="text-2xl font-bold text-gray-900">Title</h1>
</div>
```

## CSS Variables

Theme colors in `globals.css`:

```css
:root {
  --light-grey: #f5f5f5;
  --course-blue: #3b82f6;
  --course-purple: #8b5cf6;
  --course-green: #22c55e;
  --sidebar-width: 256px;
}
```

## Class Merging

Using `cn()` utility:

```typescript
import { cn } from '@/lib/utils';

<button className={cn(
  'px-4 py-2 rounded-lg',
  active && 'bg-blue-500 text-white'
)}>
```

## Icons

Lucide React:

```tsx
import { BookOpen, Calendar } from 'lucide-react';

<BookOpen className="w-5 h-5" />
```

## Animations

Custom keyframes:

```css
@keyframes slideDown {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}

.animate-slideDown { animation: slideDown 0.3s ease-out; }
```
