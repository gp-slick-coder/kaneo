import { Timer } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useToggleTimeTracking } from "@/components/settings/project-general/use-toggle-time-tracking";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsRow } from "@/components/settings/settings-row";
import { SettingsSection } from "@/components/settings/settings-section";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import useGetProject from "@/hooks/queries/project/use-get-project";

type ProjectTaskFeaturesSectionProps = {
  projectId: string;
  workspaceId: string | undefined;
  canEdit: boolean;
};

export function ProjectTaskFeaturesSection({
  projectId,
  workspaceId,
  canEdit,
}: ProjectTaskFeaturesSectionProps) {
  const { t } = useTranslation();
  const timeTrackingId = useId();
  const { data: project } = useGetProject({
    id: projectId,
    workspaceId: workspaceId ?? "",
  });
  const toggleTimeTracking = useToggleTimeTracking(project);

  return (
    <SettingsSection
      title={t("settings:projectGeneral.taskFeaturesTitle")}
      description={t("settings:projectGeneral.taskFeaturesDescription")}
    >
      <SettingsCard>
        <SettingsRow
          icon={<Timer />}
          title={
            <Label
              htmlFor={timeTrackingId}
              className="inline text-sm sm:text-sm"
            >
              {t("settings:projectGeneral.timeTrackingLabel")}
            </Label>
          }
          description={t("settings:projectGeneral.timeTrackingHint")}
        >
          <Switch
            id={timeTrackingId}
            aria-label={t("settings:projectGeneral.timeTrackingLabel")}
            checked={Boolean(project?.timeTrackingEnabled)}
            onCheckedChange={canEdit ? toggleTimeTracking : undefined}
            disabled={!canEdit || !project}
          />
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  );
}
