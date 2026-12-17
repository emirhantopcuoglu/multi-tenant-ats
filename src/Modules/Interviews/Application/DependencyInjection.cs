using Ats.Modules.Interviews.Application.Interviews;
using Ats.Shared.Contracts.Interviews;
using FluentValidation;
using MediatR;
using Microsoft.Extensions.DependencyInjection;

namespace Ats.Modules.Interviews.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddInterviewsApplication(this IServiceCollection services)
    {
        var assembly = typeof(DependencyInjection).Assembly;

        services.AddMediatR(cfg => cfg.RegisterServicesFromAssembly(assembly));
        services.AddValidatorsFromAssembly(assembly);
        services.AddTransient(
            typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));

        services.AddScoped<IInterviewDirectory, InterviewDirectory>();
        services.AddScoped<InterviewRoomAccessLoader>();
        services.AddSingleton<InterviewRoomSeats>();

        return services;
    }
}
