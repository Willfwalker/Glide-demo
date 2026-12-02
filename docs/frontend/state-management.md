# State Management

React Context providers.

## AuthContext

Firebase authentication:

```typescript
interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
}
```

## UserSettingsContext

User preferences:

```typescript
interface UserSettings {
  profile: { name, email, phone };
  display: { language, timezone, theme };
  email: { assignmentReminders, gradeNotifications };
  privacy: { analyticsEnabled };
}
```

## GlobalLoadingContext

Page loading orchestration:

```typescript
interface LoadingState {
  startPageLoading: (pageId: string) => void;
  endPageLoading: (pageId: string) => void;
  isPageLoading: (pageId: string) => boolean;
  getLoadingProgress: (pageId: string) => number;
}
```

## SidebarPreferencesContext

Sidebar customization:

```typescript
interface SidebarPreferences {
  mainItems: SidebarItem[];
  moreItems: SidebarItem[];
  moveToMore: (itemId: string) => void;
  moveToMain: (itemId: string) => void;
}
```

## StudyCenterFavoritesContext

Favorite study tools:

```typescript
interface StudyCenterFavorites {
  favorites: string[];
  toggleFavorite: (toolId: string) => void;
  isFavorite: (toolId: string) => boolean;
}
```
