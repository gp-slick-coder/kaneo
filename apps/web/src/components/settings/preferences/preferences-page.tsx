import { useTranslation } from "react-i18next";
import PageTitle from "@/components/page-title";
import { AdvancedSettingsSwitch } from "@/components/settings/advanced-settings-switch";
import { AutosaveNote } from "@/components/settings/autosave-note";
import { GeneralPreferencesSection } from "@/components/settings/preferences/general-preferences-section";
import { TaskDetailsSection } from "@/components/settings/preferences/task-details-section";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsPage } from "@/components/settings/settings-page";
import { SettingsSection } from "@/components/settings/settings-section";

export function PreferencesPage() {
  const { t } = useTranslation();

  return (
    <SettingsPage
      title={t("settings:preferencesPage.title")}
      description={t("settings:preferencesPage.subtitle")}
      actions={<AutosaveNote />}
    >
      <PageTitle title={t("settings:preferencesPage.title")} />
      <GeneralPreferencesSection />
      <TaskDetailsSection />
      <SettingsSection title={t("settings:preferencesPage.advancedTitle")}>
        <SettingsCard>
          <AdvancedSettingsSwitch />
        </SettingsCard>
      </SettingsSection>
    </SettingsPage>
  );
}
