export interface Tab<Id extends string> {
  id: Id;
  label: string;
}

interface TabNavProps<Id extends string> {
  tabs: Tab<Id>[];
  activeTab: Id;
  onChange: (tab: Id) => void;
}

export function TabNav<Id extends string>({ tabs, activeTab, onChange }: TabNavProps<Id>) {
  return (
    <nav className="nav">
      {tabs.map((tab) => (
        <button key={tab.id} className={tab.id === activeTab ? 'active' : ''} onClick={() => onChange(tab.id)}>
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
