import { createSlice, createAsyncThunk, PayloadAction, createSelector } from '@reduxjs/toolkit';

import {
    taskApi,
    Task,
    TaskTemplate,
    TaskInstance,
    TaskSyncTombstone,
    FetchTasksParams,
    PaginatedTasksResponse,
    CreateTaskV2Response,
} from '../../api/tasks';
import { RootState } from '../index';
import { Group } from '../../api/groups';
import { logout, removeAccount } from './authSlice';

interface TaskState {
    tasks: Task[];
    templates: Record<string, TaskTemplate>;
    instances: Record<string, TaskInstance>;
    syncCursor: string | null;
    pagination: PaginatedTasksResponse['pagination'] | null;
    isLoading: boolean;
    error: string | null;
    completingTaskIds: string[];
    skippingTaskIds: string[];
}

const initialState: TaskState = {
    tasks: [],
    templates: {},
    instances: {},
    syncCursor: null,
    pagination: null,
    isLoading: false,
    error: null,
    completingTaskIds: [],
    skippingTaskIds: [],
};

function projectInstanceToTask(instance: TaskInstance, template?: TaskTemplate): Task {
    return {
        _id: instance._id,
        userId: instance.userId,
        title: instance.title ?? template?.title ?? '',
        description: instance.description ?? template?.description ?? '',
        completed: instance.status === 'completed',
        skipped: instance.status === 'skipped',
        skipped_at: instance.skipped_at ?? undefined,
        dueDate: instance.dueDate || instance.occurrence_date,
        subtasks: instance.subtasks ?? template?.subtasks ?? [],
        alarm_type: instance.alarm_type ?? template?.alarm_type,
        alarm_reminder_time: instance.alarm_reminder_time ?? template?.alarm_reminder_time,
        recurrence: template?.recurrence,
        timeSlots: instance.timeSlots ?? template?.timeSlots,
        created_at: instance.created_at || instance.occurrence_date,
        updated_at: instance.updated_at || instance.occurrence_date,
        template_id: instance.template_id,
        template_type: template?.type,
        occurrence_date: instance.occurrence_date,
        status: instance.status,
    };
}

function rebuildTasks(
    templates: Record<string, TaskTemplate>,
    instances: Record<string, TaskInstance>
): Task[] {
    return Object.values(instances)
        .filter((inst) => !inst.deleted_at)
        .map((inst) => projectInstanceToTask(inst, templates[inst.template_id]));
}

export const syncTasks = createAsyncThunk(
    'tasks/sync',
    async (_, { getState, rejectWithValue }) => {
        try {
            const state = getState() as RootState;
            let cursor: string | undefined = state.tasks.syncCursor || undefined;
            let fullResync = false;

            const allTemplates: TaskTemplate[] = [];
            const allInstances: TaskInstance[] = [];
            const allTombstones: TaskSyncTombstone[] = [];

            let relevanceAfter: string | undefined;
            let hasMore = true;
            let latestCursor: string | null = cursor ?? null;

            while (hasMore) {
                const res = await taskApi.sync({
                    cursor,
                    now: new Date().toISOString(),
                    lookaheadDays: 30,
                    lookbackDays: 7,
                    relevanceAfter,
                });

                const data = res.data;

                if (data.fullResyncRequired) {
                    fullResync = true;
                    cursor = undefined;
                    relevanceAfter = undefined;
                    allTemplates.length = 0;
                    allInstances.length = 0;
                    allTombstones.length = 0;
                    continue;
                }

                if (data.templates?.length) allTemplates.push(...data.templates);
                if (data.instances?.length) allInstances.push(...data.instances);
                if (data.tombstones?.length) allTombstones.push(...data.tombstones);

                if (data.nextCursor) {
                    latestCursor = data.nextCursor;
                    cursor = data.nextCursor;
                }

                relevanceAfter = data.relevanceAfter || undefined;
                hasMore = Boolean(data.hasMore);
            }

            return {
                templates: allTemplates,
                instances: allInstances,
                tombstones: allTombstones,
                nextCursor: latestCursor,
                fullResync,
            };
        } catch (err: any) {
            return rejectWithValue(
                err?.response?.data?.message || err?.message || 'Failed to sync tasks'
            );
        }
    }
);

// Legacy alias kept for any remaining callers; delegates to syncTasks
export const fetchTasks = createAsyncThunk(
    'tasks/fetchAll',
    async (params?: FetchTasksParams) => {
        const response = await taskApi.getAll(params);
        return { data: response.data, params };
    }
);

export const completeTask = createAsyncThunk(
    'tasks/complete',
    async (id: string, { rejectWithValue }) => {
        try {
            const response = await taskApi.completeInstance(id);
            return response.data;
        } catch (err: any) {
            return rejectWithValue(
                err?.response?.data?.message || err?.message || 'Failed to complete task'
            );
        }
    }
);

export const skipTask = createAsyncThunk(
    'tasks/skip',
    async (id: string, { rejectWithValue, dispatch }) => {
        try {
            const response = await taskApi.skip(id);
            dispatch(syncTasks());
            return response.data;
        } catch (err: any) {
            return rejectWithValue(
                err?.response?.data?.error ||
                    err?.response?.data?.message ||
                    err?.message ||
                    'Failed to skip task'
            );
        }
    }
);

const taskSlice = createSlice({
    name: 'tasks',
    initialState,
    reducers: {
        clearTasks: (state) => {
            state.tasks = [];
            state.templates = {};
            state.instances = {};
            state.syncCursor = null;
            state.pagination = null;
        },
        removeTask: (state, action: PayloadAction<string>) => {
            const id = action.payload;
            if (state.instances[id]) {
                delete state.instances[id];
                state.tasks = rebuildTasks(state.templates, state.instances);
            } else {
                state.tasks = state.tasks.filter((t) => t._id !== id);
            }
        },
        updateTask: (state, action: PayloadAction<Task>) => {
            const index = state.tasks.findIndex((t) => t._id === action.payload._id);
            if (index !== -1) {
                state.tasks[index] = action.payload;
            }
        },
        addV2Task: (state, action: PayloadAction<CreateTaskV2Response>) => {
            const { template, instances } = action.payload;
            if (template?._id) {
                state.templates[template._id] = template;
            }
            for (const inst of instances || []) {
                state.instances[inst._id] = inst;
            }
            state.tasks = rebuildTasks(state.templates, state.instances);
        },
        addTasks: (state, action: PayloadAction<Task | Task[]>) => {
            const incoming = Array.isArray(action.payload) ? action.payload : [action.payload];
            const currentIds = new Set(state.tasks.map((t) => t._id));
            const newTasks = incoming.filter((t) => !currentIds.has(t._id));
            state.tasks = [...newTasks, ...state.tasks];
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(syncTasks.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(syncTasks.fulfilled, (state, action) => {
                state.isLoading = false;
                const { templates, instances, tombstones, nextCursor, fullResync } = action.payload;

                if (fullResync) {
                    state.templates = {};
                    state.instances = {};
                    state.syncCursor = null;
                }

                for (const tpl of templates) {
                    if (tpl.deleted_at) {
                        delete state.templates[tpl._id];
                    } else {
                        state.templates[tpl._id] = tpl;
                    }
                }

                for (const inst of instances) {
                    if (inst.deleted_at) {
                        delete state.instances[inst._id];
                    } else {
                        state.instances[inst._id] = inst;
                    }
                }

                for (const tomb of tombstones) {
                    if (tomb.entityType === 'template') {
                        delete state.templates[tomb.id];
                    } else if (tomb.entityType === 'instance') {
                        delete state.instances[tomb.id];
                    }
                }

                if (nextCursor) {
                    state.syncCursor = nextCursor;
                }

                state.tasks = rebuildTasks(state.templates, state.instances);
            })
            .addCase(syncTasks.rejected, (state, action) => {
                state.isLoading = false;
                state.error = (action.payload as string) || action.error.message || 'Failed to sync tasks';
            })
            .addCase(fetchTasks.pending, (state) => {
                state.isLoading = true;
            })
            .addCase(fetchTasks.fulfilled, (state, action) => {
                state.isLoading = false;
                const { data, params } = action.payload;

                let incomingTasks: Task[] = [];
                let incomingPagination = null;

                if (Array.isArray(data)) {
                    incomingTasks = data;
                } else {
                    incomingTasks = data.tasks;
                    incomingPagination = data.pagination;
                }

                if (params?.created_at || (params?.pageNumber && params.pageNumber > 1)) {
                    const currentIds = new Set(state.tasks.map((t) => t._id));
                    const newTasks = incomingTasks.filter((t) => !currentIds.has(t._id));
                    state.tasks = [...state.tasks, ...newTasks];
                    state.pagination = incomingPagination;
                } else {
                    state.tasks = incomingTasks;
                    state.pagination = incomingPagination;
                }
            })
            .addCase(fetchTasks.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.error.message || 'Failed to fetch tasks';
            })
            .addCase('persist/REHYDRATE', (state) => {
                state.completingTaskIds = [];
                state.skippingTaskIds = [];
                state.isLoading = false;
                if (!state.templates) state.templates = {};
                if (!state.instances) state.instances = {};
                if (state.syncCursor === undefined) state.syncCursor = null;
            })
            .addCase(completeTask.pending, (state, action) => {
                const id = action.meta.arg;
                if (!state.completingTaskIds) state.completingTaskIds = [];
                if (!state.completingTaskIds.includes(id)) {
                    state.completingTaskIds.push(id);
                }
            })
            .addCase(completeTask.fulfilled, (state, action) => {
                const id = action.meta.arg;
                state.completingTaskIds = (state.completingTaskIds || []).filter((taskId) => taskId !== id);
                const { instance, nextInstance } = action.payload || {};
                if (instance?._id) {
                    state.instances[instance._id] = instance;
                }
                if (nextInstance?._id) {
                    state.instances[nextInstance._id] = nextInstance;
                }
                state.tasks = rebuildTasks(state.templates, state.instances);
            })
            .addCase(completeTask.rejected, (state, action) => {
                const id = action.meta.arg;
                state.completingTaskIds = (state.completingTaskIds || []).filter((taskId) => taskId !== id);
                state.error = (action.payload as string) || action.error?.message || 'Failed to complete task';
            })
            .addCase(skipTask.pending, (state, action) => {
                const id = action.meta.arg;
                if (!state.skippingTaskIds) state.skippingTaskIds = [];
                if (!state.skippingTaskIds.includes(id)) {
                    state.skippingTaskIds.push(id);
                }
            })
            .addCase(skipTask.fulfilled, (state, action) => {
                const id = action.meta.arg;
                state.skippingTaskIds = (state.skippingTaskIds || []).filter((taskId) => taskId !== id);
                if (action.payload?._id) {
                    const index = state.tasks.findIndex((t) => t._id === action.payload._id);
                    if (index !== -1) {
                        state.tasks[index] = action.payload;
                    }
                }
            })
            .addCase(skipTask.rejected, (state, action) => {
                const id = action.meta.arg;
                state.skippingTaskIds = (state.skippingTaskIds || []).filter((taskId) => taskId !== id);
                state.error = (action.payload as string) || action.error?.message || 'Failed to skip task';
            })
            .addCase(logout, (state) => {
                state.tasks = [];
                state.templates = {};
                state.instances = {};
                state.syncCursor = null;
                state.pagination = null;
                state.error = null;
                state.completingTaskIds = [];
                state.skippingTaskIds = [];
            })
            .addCase(removeAccount, (state) => {
                state.tasks = [];
                state.templates = {};
                state.instances = {};
                state.syncCursor = null;
                state.pagination = null;
                state.error = null;
                state.completingTaskIds = [];
                state.skippingTaskIds = [];
            });
    },
});

export const { clearTasks, removeTask, updateTask, addV2Task, addTasks } = taskSlice.actions;

export const selectUnifiedTasks = createSelector(
    [
        (state: RootState) => state.tasks.tasks,
        (state: RootState) => state.auth.currentUserId,
        (state: RootState) => state.groups.groups,
    ],
    (personalTasks, currentUserId, groups) => {
        const groupTasks = groups.flatMap((group: Group) =>
            (group.tasks || [])
                .filter((task: any) => task.userId === currentUserId)
                .map((task: any) => ({
                    ...task,
                    groupId: group._id,
                    groupName: group.name,
                    title: task.task,
                    dueDate: task.duedate,
                }))
        );

        return [...personalTasks, ...groupTasks];
    }
);

export default taskSlice.reducer;
