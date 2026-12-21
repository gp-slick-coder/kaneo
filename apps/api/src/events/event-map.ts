// Payloads of events whose shape the compiler checks. publishEvent() rejects
// a misspelled or missing field for every event listed here; events not
// listed yet still accept any payload until they are migrated.
export interface EventMap {
  "project.updated": {
    projectId: string;
    // Hints that tell clients which project data to refetch.
    linksChanged?: boolean;
    customFieldsChanged?: boolean;
  };
}

export type EventName = keyof EventMap;

// What publishers pass for an event name.
export type PublishedEventData<K extends string> = K extends EventName
  ? EventMap[K]
  : unknown;

// What subscribers receive: publishEvent() adds the initiator from the
// request context to every object payload.
export type EventData<K extends EventName> = EventMap[K] & {
  initiatorId?: string;
};

export type ProjectUpdated = EventData<"project.updated">;
