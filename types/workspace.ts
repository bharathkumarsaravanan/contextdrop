export type Workspace = {
    id: string;
    user_id: string;
    name: string;
    description: string | null;
    created_at: string | null;
    is_demo: boolean;
}

export type DemoWorkspace = Omit<Workspace, "is_demo"> & { is_demo: true };
