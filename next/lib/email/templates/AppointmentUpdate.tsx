import React from "react";
import { BaseTemplate, EmailButton, EmailHeading, EmailText } from "./BaseTemplate";

export function AppointmentUpdate({
  name,
  update,
  date,
  url,
}: {
  name?: string;
  update: string;
  date: string;
  url: string;
}) {
  return (
    <BaseTemplate title="Appointment update">
      <EmailHeading>Appointment update</EmailHeading>
      <EmailText>Hi {name || "there"}, {update} for {date}.</EmailText>
      <EmailButton href={url}>View appointment</EmailButton>
    </BaseTemplate>
  );
}
