import { useTranslation } from "react-i18next";
import { Sheet } from "@/components/sheet";

import { AddRelationBody } from "./add-relation-body";
import type { AddRelationProps } from "./add-relation-props";

export function AddRelationSheet({
  visible,
  ...props
}: AddRelationProps & { visible: boolean }) {
  const { t } = useTranslation(["mobile"]);
  return (
    <Sheet
      visible={visible}
      onClose={props.onClose}
      title={t("mobile:taskDetail.relations.link")}
    >
      <AddRelationBody {...props} />
    </Sheet>
  );
}
