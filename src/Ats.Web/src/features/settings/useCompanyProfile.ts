import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getCompanyProfile,
  removeCompanyLogo,
  updateCompanyProfile,
  uploadCompanyLogo,
} from './companyProfileApi';

export const companyProfileKey = ['company', 'profile'] as const;

export function useCompanyProfile() {
  return useQuery({
    queryKey: companyProfileKey,
    queryFn: getCompanyProfile,
  });
}

/* The PUT returns the saved profile, so update the cache directly. */
export function useUpdateCompanyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: companyProfileKey,
    mutationFn: updateCompanyProfile,
    onSuccess: (profile) => queryClient.setQueryData(companyProfileKey, profile),
  });
}

export function useUploadCompanyLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: companyProfileKey,
    mutationFn: ({ file, version }: { file: File; version: number }) => uploadCompanyLogo(file, version),
    onSuccess: (profile) => queryClient.setQueryData(companyProfileKey, profile),
  });
}

export function useRemoveCompanyLogo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: companyProfileKey,
    mutationFn: removeCompanyLogo,
    onSuccess: (profile) => queryClient.setQueryData(companyProfileKey, profile),
  });
}
