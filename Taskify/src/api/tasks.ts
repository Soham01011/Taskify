import client from './client';

export interface Subtask {
    _id?: string;
    title: string;
    completed: boolean;
    dueDate?: string;
}

export interface Task {
    _id: string;
    userId: string;
    title: string;
    description: string;
    completed: boolean;
    dueDate: string;
    subtasks: Subtask[];
    alarm_type?: 'push' | 'alarm';
    alarm_reminder_time?: string;
    recurrence?: {
        frequency: 'none' | 'daily' | 'weekly' | 'monthly' | 'six-months' | 'annually' | 'schedule' | 'scheduled';
        startDate?: string;
        endDate?: string;
        time?: string;
        originTaskId?: string;
        daysOfWeek?: number[];
        dayOfMonth?: number;
        lastWeekend?: boolean;
        timeOfDay?: string;
    };
    timeSlots?: {
        hours: number;
        minutes: number;
    }[];
    created_at: string;
    updated_at: string;
    groupId?: string;
    groupName?: string;
    skipped?: boolean;
    skipped_at?: string | Date;
    // v2 master/instance metadata when projected from TaskInstance + TaskTemplate
    template_id?: string;
    template_type?: 'single' | 'recurring' | 'scheduled';
    occurrence_date?: string;
    status?: 'pending' | 'completed' | 'skipped';
}

export interface TaskTemplate {
    _id: string;
    userId: string;
    title: string;
    description?: string;
    type: 'single' | 'recurring' | 'scheduled';
    dueDate?: string;
    subtasks?: Subtask[];
    timeSlots?: { hours: number; minutes: number }[];
    alarm_type?: 'push' | 'alarm';
    alarm_reminder_time?: string;
    recurrence?: Task['recurrence'];
    next_occurrence_at?: string | null;
    last_completed_occurrence_at?: string | null;
    created_at?: string;
    updated_at?: string;
    deleted_at?: string | null;
}

export interface TaskInstance {
    _id: string;
    userId: string;
    template_id: string;
    title?: string;
    description?: string;
    dueDate?: string;
    occurrence_date: string;
    status: 'pending' | 'completed' | 'skipped';
    completed_at?: string | null;
    skipped_at?: string | null;
    subtasks?: Subtask[];
    timeSlots?: { hours: number; minutes: number }[];
    alarm_type?: 'push' | 'alarm';
    alarm_reminder_time?: string;
    created_at?: string;
    updated_at?: string;
    deleted_at?: string | null;
}

export interface TaskSyncParams {
    cursor?: string;
    now?: string;
    lookaheadDays?: number;
    lookbackDays?: number;
    limit?: number;
    after?: string;
    relevanceAfter?: string;
}

export interface TaskSyncTombstone {
    entityType: 'template' | 'instance';
    id: string;
}

export interface TaskSyncResponse {
    templates?: TaskTemplate[];
    instances?: TaskInstance[];
    tombstones?: TaskSyncTombstone[];
    nextCursor?: string | null;
    relevanceAfter?: string | null;
    hasMore?: boolean;
    fullResyncRequired?: boolean;
}

export interface CreateTaskV2Response {
    template: TaskTemplate;
    instances: TaskInstance[];
}

export interface CompleteInstanceResponse {
    instance: TaskInstance;
    nextInstance: TaskInstance | null;
}

export interface FetchTasksParams {
    pageNumber?: number;
    pageSize?: number;
    created_at?: string;
}

export interface PaginatedTasksResponse {
    tasks: Task[];
    pagination: {
        totalTasks: number;
        currentPage: number;
        pageSize: number;
        totalPages: number;
    };
}

export interface SkippedRecurringTaskItem {
    id: string;
    title: string;
    skipped_at: string | Date;
}

export interface WeeklyEvaluationResponse {
    week: string;
    weeks_ago?: number;
    evaluation_window: {
        from: string;
        to: string;
    };
    summary: {
        total_tasks: number;
        completed: number;
        incomplete: number;
        overdue: number;
        on_time: number;
        completion_rate_percent: number;
        recurring_tasks: number;
        one_off_tasks: number;
        skipped_recurring_tasks?: number;
    };
    subtasks: {
        total: number;
        completed: number;
        completion_rate_percent: number;
    };
    daily_breakdown: Record<string, { due: number; completed: number }>;
    insights: {
        most_productive_day: string | null;
        most_productive_day_completions: number;
    };
    skipped_recurring?: {
        count: number;
        tasks: SkippedRecurringTaskItem[];
    };
}

export interface RecurringTemplateMetric {
    template_id: string;
    title: string;
    frequency: string;
    completed_count: number;
    skipped_count: number;
    total_count: number;
    current_streak: number;
    longest_streak: number;
    completion_rate_percent: number;
}

export interface ScheduledTemplateMetric {
    template_id: string;
    title: string;
    start_date?: string;
    end_date?: string;
    completed_count: number;
    pending_count: number;
    total_instances: number;
}

export interface TaskTemplateAnalyticsResponse {
    summary: {
        recurring_templates_count: number;
        scheduled_templates_count: number;
        total_recurring_completed: number;
        total_recurring_skipped: number;
        overall_recurring_completion_rate_percent: number;
    };
    recurring: RecurringTemplateMetric[];
    scheduled: ScheduledTemplateMetric[];
}

export interface WeeklyEvaluationLockedResponse {
    error: string;
    message: string;
    week: string;
    next_available_after: string;
}

export const taskApi = {
    getAll: (params?: FetchTasksParams) => client.get<Task[] | PaginatedTasksResponse>('/tasks/', { params }),


    create: (data: {
        title: string;
        description?: string;
        dueDate?: string;
        subtasks?: { title: string; dueDate?: string }[];
        alarm_type?: 'push' | 'alarm';
        alarm_reminder_time?: string;
        created_at?: Date;
        updated_at?: Date;
        timeSlots?: { hours: number; minutes: number }[];
        timeSlot?: { hours: number; minutes: number } | number;
        recurrence?: {
            frequency: 'none' | 'daily' | 'weekly' | 'monthly' | 'six-months' | 'annually' | 'schedule' | 'scheduled';
            startDate?: string;
            endDate?: string;
            time?: string;
            originTaskId?: string;
            daysOfWeek?: number[];
            dayOfMonth?: number;
            lastWeekend?: boolean;
            timeOfDay?: string;
        };
    }) =>
        client.post<Task | Task[] | CreateTaskV2Response>('/v2/tasks/', data),

    sync: (params?: TaskSyncParams) =>
        client.get<TaskSyncResponse>('/v2/tasks/sync', { params }),

    createV2: (data: {
        title: string;
        description?: string;
        dueDate?: string;
        subtasks?: { title: string; dueDate?: string }[];
        alarm_type?: 'push' | 'alarm';
        alarm_reminder_time?: string;
        timeSlots?: { hours: number; minutes: number }[];
        recurrence?: Task['recurrence'];
    }) =>
        client.post<CreateTaskV2Response>('/v2/tasks', data),

    completeInstance: (id: string) =>
        client.patch<CompleteInstanceResponse>(`/v2/tasks/instances/${id}/complete`),

    updateInstance: (id: string, data: Partial<TaskInstance>) =>
        client.patch<TaskInstance>(`/v2/tasks/instances/${id}`, data),

    deleteInstance: (id: string) =>
        client.delete<{ message: string; instance: TaskInstance }>(`/v2/tasks/instances/${id}`),

    deleteTemplate: (id: string) =>
        client.delete<{ message: string; template: TaskTemplate }>(`/v2/tasks/templates/${id}`),

    update: (id: string, data: Partial<Task>) =>
        client.put<Task>(`/tasks/${id}/`, data),

    complete: (id: string) =>
        client.patch<Task>(`/tasks/${id}/complete/`),

    skip: (id: string) =>
        client.patch<Task>(`/v2/tasks/instances/${id}/skip/`),

    addSubtask: (id: string, data: { title: string; dueDate?: string }) =>
        client.post<Task>(`/tasks/${id}/subtasks/`, data),

    updateSubtask: (taskId: string, subtaskId: string, data: Partial<Subtask>) =>
        client.put<Task>(`/tasks/${taskId}/subtasks/${subtaskId}/`, data),

    delete: (id: string) =>
        client.delete(`/tasks/${id}/`),

    deleteSubtask: (taskId: string, subtaskId: string) =>
        client.delete<Task>(`/tasks/${taskId}/subtasks/${subtaskId}/`),

    /**
     * Fetches the weekly evaluation report for the previous completed calendar week (Mon–Sun UTC).
     *
     * The device's local time is read and converted to a UTC ISO 8601 string via
     * `new Date().toISOString()` — JavaScript's Date always serialises to UTC, so no
     * manual timezone conversion is required.
     *
     * Returns 200 with the report on the first call for a given past week, or 423
     * (Locked) if the report has already been viewed.
     */
    getWeeklyEvaluation: () => {
        // `new Date()` captures the device's current local moment; `.toISOString()`
        // converts it to a UTC ISO 8601 string (e.g. "2026-09-10T14:00:00.000Z").
        const clientTime = new Date().toISOString();
        return client.get<WeeklyEvaluationResponse>('/tasks/weekly-evaluation', {
            params: { clientTime },
        });
    },

    getTemplateAnalytics: () =>
        client.get<TaskTemplateAnalyticsResponse>('/v2/tasks/analytics'),
};

