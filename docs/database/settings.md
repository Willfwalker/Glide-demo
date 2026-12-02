# Settings Schemas

## Preferences

Path: `/users/{uid}/settings/preferences`

```typescript
interface Preferences {
  display: {
    language: string;
    timezone: string;
    theme: 'light' | 'dark' | 'system';
    scrollbarStyle: 'default' | 'minimal';
  };

  email: {
    assignmentReminders: boolean;
    gradeNotifications: boolean;
    announcementDigest: boolean;
  };

  privacy: {
    analyticsEnabled: boolean;
    dataSharingEnabled: boolean;
  };

  academic: {
    gpaCalculation: 'weighted' | 'unweighted';
    gradeFormat: 'percentage' | 'letter' | 'points';
    showCompletedAssignments: boolean;
  };

  updatedAt: Timestamp;
}
```

## Sidebar

Path: `/users/{uid}/settings/sidebar`

```typescript
interface SidebarSettings {
  mainItems: SidebarItem[];
  moreItems: SidebarItem[];
  updatedAt: Timestamp;
}

interface SidebarItem {
  id: string;
  label: string;
  icon: string;
  href: string;
  order: number;
}
```

## Study Center Favorites

Path: `/users/{uid}/settings/study-center-favorites`

```typescript
interface StudyCenterFavorites {
  favorites: string[];  // Tool IDs
  updatedAt: Timestamp;
}
```
